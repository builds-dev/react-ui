import { execFileSync, spawnSync } from 'node:child_process'
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import * as esbuild from 'esbuild'
import { local, page_build_options, root, use_local_browsers } from '../scripts/tools.js'

/*
	A/B benchmark of the library at two versions, in headless Chromium.

		npm run bench -- [--base=REF|DIR] [--candidate=REF|DIR|worktree] [--scenarios=a,b] [--rounds=N] [--iterations=N] [--warmup=N] [--cpus=LIST]

	`--base` (default HEAD) and `--candidate` (default `worktree`, the uncommitted working tree) are each bundled with this same harness
	(`bench/page.jsx`, `bench/scenarios.jsx`) and production React. A REF is a git commit; a DIR is an absolute path to a tree with `src/`.

	How noise is kept out of the comparison:
	- Each round opens a fresh page for each version, and both stay open. Sequences (see `page.jsx`) alternate between them, A B B A A B ...,
		so the two sequences of a pair run within a fraction of a second of each other. A laptop slows by as much as a third as it heats under load,
		and comparing whole runs one after the other mostly measures that.
	- A metric's change in a round is the median over pairs of candidate / base. The reported change is the median over rounds,
		with a 95% bootstrap confidence interval over rounds (which also covers differences between pages, e.g. JIT decisions).
	- The page is cross-origin isolated, so `performance.now()` has 5µs resolution rather than 100µs.
	- Garbage is collected before each step of a sequence.
	- `--cpus` pins the browser to the given CPUs with `taskset` (Linux). On a CPU with cores of two kinds, give one hardware thread of each of a few cores of the faster kind
		(e.g. `--cpus=2,4,6` on an i7-1260P), so that the browser is not moved between kinds of core and no two of its threads share a core.
	Compare a version with itself (`--candidate=HEAD`) to see the noise floor.

	Everything is written to `local/bench`.
*/

const { values: options } = parseArgs({
	options: {
		base: { type: 'string', default: 'HEAD' },
		candidate: { type: 'string', default: 'worktree' },
		scenarios: { type: 'string' },
		rounds: { type: 'string', default: '6' },
		iterations: { type: 'string', default: '10' },
		warmup: { type: 'string', default: '3' },
		rerenders: { type: 'string', default: '5' },
		cpus: { type: 'string' },
		idle: { type: 'string', default: 'stack' },
		profile: { type: 'string' },
		'profile-variant': { type: 'string', default: 'candidate' },
		json: { type: 'string' }
	},
	// `equivalence.js` imports this module, with its own arguments.
	strict: false
})

const bench_dir = join(local, 'bench')
const variants_dir = join(bench_dir, 'variants')

const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()

const copy_harness = dir => {
	mkdirSync(join(dir, 'bench'), { recursive: true })
	for (const file of readdirSync(join(root, 'bench'))) {
		if (/\.(jsx?|mjs)$/.test(file)) {
			cpSync(join(root, 'bench', file), join(dir, 'bench', file))
		}
	}
}

// Returns the directory of the tree to bundle for `ref`, with this harness copied into it.
export const prepare = (label, ref) => {
	if (ref === 'worktree') {
		return { label, ref, sha: 'worktree', dir: root }
	}
	// A directory holding a tree to measure, e.g. a commit with a change applied that is not committed.
	if (ref.startsWith('/')) {
		copy_harness(ref)
		return { label, ref, sha: ref.split('/').pop(), dir: ref }
	}
	const sha = git('rev-parse', '--short', ref)
	const dir = join(variants_dir, `${label}-${sha}`)
	rmSync(dir, { recursive: true, force: true })
	mkdirSync(dir, { recursive: true })
	execFileSync('sh', [ '-c', `git archive ${sha} src | tar -x -C "${dir}"` ], { cwd: root })
	copy_harness(dir)
	return { label, ref, sha, dir }
}

/*
	Versions before 5f6de30 (or rather, before the style sheet of `src/style_sheet.js`) defined their classes with Linaria's `css`, which was compiled when they were built.
	This stands in for it: each `css` is a class whose rule holds the text given, in which rules nested with `&` are CSS nesting (which current Chromium implements).
	Class names differ from Linaria's, which `equivalence.js --classes=computed` allows for.
*/
const linaria_stand_in = {
	name: 'linaria-stand-in',
	setup (build) {
		build.onResolve({ filter: /^@linaria\/core$/ }, () => ({ path: 'linaria', namespace: 'linaria-stand-in' }))
		build.onLoad({ filter: /.*/, namespace: 'linaria-stand-in' }, () => ({
			contents: `
				let count = 0
				let element
				export const css = (strings, ...values) => {
					const name = 'linaria_' + count++
					if (typeof document !== 'undefined') {
						element = element || document.head.appendChild(document.createElement('style'))
						element.textContent += '.' + name + ' {' + String.raw({ raw: strings }, ...values) + '}\\n'
					}
					return name
				}
			`
		}))
	}
}

// Bundles `input` of the variant (a path within its tree) for a page, and returns the path of the bundle, in `local/bench`.
export const build = async (variant, input = 'bench/page.jsx') => {
	const outfile = join(bench_dir, 'bundles', `${variant.label}-${variant.sha}`, input.replace(/\.jsx?$/, '.js'))
	await esbuild.build({
		...page_build_options({ run: 'bench', node_env: 'production' }),
		entryPoints: [ join(variant.dir, input) ],
		outfile,
		// A variant's tree has no `node_modules` of its own.
		nodePaths: [ join(root, 'node_modules') ],
		plugins: [ linaria_stand_in ]
	})
	return outfile
}

const headless_shell = () => {
	const browsers = join(local, 'browsers')
	const dir = readdirSync(browsers).filter(x => x.startsWith('chromium_headless_shell-')).sort().pop()
	return join(browsers, dir, 'chrome-headless-shell-linux64/chrome-headless-shell')
}

export const launch = async (cpus = options.cpus) => {
	use_local_browsers([ 'chromium' ])
	const { chromium } = await import('playwright-core')
	let executablePath
	if (cpus) {
		executablePath = join(bench_dir, 'chrome-pinned.sh')
		mkdirSync(bench_dir, { recursive: true })
		writeFileSync(executablePath, `#!/bin/sh\nexec taskset -c ${cpus} "${headless_shell()}" "$@"\n`)
		chmodSync(executablePath, 0o755)
	}
	return chromium.launch({
		executablePath,
		headless: true,
		args: [
			'--js-flags=--expose-gc',
			'--enable-precise-memory-info',
			'--disable-background-timer-throttling',
			'--disable-renderer-backgrounding',
			'--disable-backgrounding-occluded-windows'
		]
	})
}

// The page is served from a localhost origin (a secure context) with the headers that make it cross-origin isolated, for 5µs timer resolution.
export const open = async (browser, bundle, global = '__bench') => {
	const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
	page.on('pageerror', error => console.error('page error:', error))
	const script = readFileSync(bundle, 'utf8')
	await page.route('http://localhost:4173/**', route => route.fulfill({
		status: 200,
		headers: {
			'content-type': route.request().url().endsWith('.js') ? 'text/javascript' : 'text/html',
			'cross-origin-opener-policy': 'same-origin',
			'cross-origin-embedder-policy': 'require-corp'
		},
		body: route.request().url().endsWith('.js')
			? script
			: '<!doctype html><html><head></head><body><script src="/page.js"></script></body></html>'
	}))
	await page.goto('http://localhost:4173/')
	await page.waitForFunction(global => window[global], global)
	return page
}

const median = xs => {
	const s = [ ...xs ].sort((a, b) => a - b)
	const m = s.length >> 1
	return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

// Deterministic, so that a report can be reproduced from its samples.
const random = (seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32)(12345)

const bootstrap_ci = (xs, statistic = median, n = 4000) => {
	const values = []
	for (let i = 0; i < n; ++i) {
		values.push(statistic(xs.map(() => xs[Math.floor(random() * xs.length)])))
	}
	values.sort((a, b) => a - b)
	return [ values[Math.floor(n * 0.025)], values[Math.floor(n * 0.975)] ]
}

const metric_names = [
	'mount.script', 'mount.layout',
	'rerender.script', 'rerender.layout',
	'update_leaf.script', 'update_leaf.layout',
	'unmount.script',
	'heap.retained'
]

const get = (sample, name) => name.split('.').reduce((x, key) => x[key], sample)

export const idle_cost = async (page, scenario) => {
	const client = await page.context().newCDPSession(page)
	await client.send('Performance.enable')
	await page.evaluate(name => window.__bench.mount_idle(name), scenario)
	const before = await client.send('Performance.getMetrics')
	await page.waitForTimeout(1000)
	const after = await client.send('Performance.getMetrics')
	await page.evaluate(() => window.__bench.unmount_idle())
	await client.detach()
	const value = (metrics, name) => metrics.metrics.find(x => x.name === name).value
	const seconds = value(after, 'Timestamp') - value(before, 'Timestamp')
	// ms of main-thread task time per second
	return (value(after, 'TaskDuration') - value(before, 'TaskDuration')) * 1000 / seconds
}

const format = x => x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x >= 1 ? x.toFixed(2) : x.toFixed(3)
const percent = x => (x >= 0 ? '+' : '') + (x * 100).toFixed(1) + '%'

const profile = async (browser, bundle, scenario) => {
	const page = await open(browser, bundle)
	const client = await page.context().newCDPSession(page)
	await client.send('Profiler.enable')
	await client.send('Profiler.setSamplingInterval', { interval: 50 })
	await page.evaluate(opts => window.__bench.run(opts), { name: scenario, iterations: 0, warmup: 3 })
	await client.send('Profiler.start')
	await page.evaluate(opts => window.__bench.run(opts), { name: scenario, iterations: 10, warmup: 0 })
	const { profile } = await client.send('Profiler.stop')
	await page.close()
	const file = join(bench_dir, `${scenario}.cpuprofile`)
	writeFileSync(file, JSON.stringify(profile))
	// Self time by function.
	const dt = new Map()
	profile.samples.forEach((id, i) => dt.set(id, (dt.get(id) || 0) + (profile.timeDeltas[i] || 0)))
	const by_function = new Map()
	let total = 0
	for (const node of profile.nodes) {
		const { functionName, lineNumber, url } = node.callFrame
		const time = (dt.get(node.id) || 0) / 1000
		total += time
		const key = `${functionName || '(anonymous)'} ${url ? url.split('/').pop() : ''}:${lineNumber + 1}`
		by_function.set(key, (by_function.get(key) || 0) + time)
	}
	console.log(`profile written to ${file}; self time by function (total ${format(total)} ms):`)
	;[ ...by_function ].sort((a, b) => b[1] - a[1]).slice(0, 40)
		.forEach(([ key, time ]) => console.log(`${format(time).padStart(8)} ms  ${(time / total * 100).toFixed(1).padStart(5)}%  ${key}`))
}

const main = async () => {
	const base = prepare('base', options.base)
	const candidate = prepare('candidate', options.candidate)
	const bundles = {}
	for (const variant of [ base, candidate ]) {
		bundles[variant.label] = await build(variant)
	}
	const browser = await launch()
	try {
		if (options.profile) {
			await profile(browser, bundles[options['profile-variant']], options.profile)
			return
		}
		const probe = await open(browser, bundles.candidate)
		const all_scenarios = await probe.evaluate(() => window.__bench.scenarios)
		const isolated = await probe.evaluate(() => window.crossOriginIsolated)
		await probe.close()
		const scenarios = options.scenarios ? options.scenarios.split(',') : all_scenarios
		const rounds = Number(options.rounds)
		const iterations = Number(options.iterations)
		const rerenders = Number(options.rerenders)
		// samples[label][scenario][metric][round] = [ value of each iteration ]
		const samples = { base: {}, candidate: {} }
		const idle = { base: [], candidate: [] }
		console.log(`base: ${options.base} (${base.sha}), candidate: ${options.candidate} (${candidate.sha}), ${rounds} rounds × ${iterations} pairs, cpus ${options.cpus}, cross-origin isolated: ${isolated}`)
		for (let round = 0; round < rounds; ++round) {
			const pages = {
				base: await open(browser, bundles.base),
				candidate: await open(browser, bundles.candidate)
			}
			for (const scenario of scenarios) {
				const run_one = label => pages[label].evaluate(opts => window.__bench.run_one(opts), { name: scenario, rerenders })
				for (let i = 0; i < Number(options.warmup); ++i) {
					await run_one('base')
					await run_one('candidate')
				}
				for (let i = 0; i < iterations; ++i) {
					// A B B A A B ...
					const order = (i + round) % 2 === 0 ? [ 'base', 'candidate' ] : [ 'candidate', 'base' ]
					for (const label of order) {
						const sample = await run_one(label)
						const s = samples[label][scenario] ??= {}
						for (const metric of metric_names) {
							((s[metric] ??= [])[round] ??= []).push(get(sample, metric))
						}
					}
				}
			}
			if (options.idle && scenarios.includes(options.idle)) {
				for (const label of round % 2 === 0 ? [ 'base', 'candidate' ] : [ 'candidate', 'base' ]) {
					idle[label].push(await idle_cost(pages[label], options.idle))
				}
			}
			await pages.base.close()
			await pages.candidate.close()
			process.stderr.write(`round ${round + 1}/${rounds} done\n`)
		}
		const report = []
		const row = (scenario, metric, per_round_ratios, a, b) => {
			const [ low, high ] = bootstrap_ci(per_round_ratios)
			const change = median(per_round_ratios) - 1
			const significant = low > 1 || high < 1
			report.push({ scenario, metric, base: a, candidate: b, change, ci: [ low - 1, high - 1 ] })
			console.log(
				`${scenario.padEnd(15)} ${metric.padEnd(19)} ${format(a).padStart(8)} ${format(b).padStart(8)}  ${percent(change).padStart(7)}  [${percent(low - 1)}, ${percent(high - 1)}]${significant ? ' *' : ''}`
			)
		}
		console.log(`\n${'scenario'.padEnd(15)} ${'metric (ms; KiB)'.padEnd(19)} ${'base'.padStart(8)} ${'cand.'.padStart(8)}  ${'change'.padStart(7)}  95% CI (* excludes 0)`)
		for (const scenario of scenarios) {
			for (const metric of metric_names) {
				const a = samples.base[scenario][metric]
				const b = samples.candidate[scenario][metric]
				// Pairs are consecutive sequences, so a ratio of zeros (a metric below timer resolution) is treated as no change.
				const per_round_ratios = a.map((xs, round) => median(xs.map((x, i) => {
					const y = b[round][i]
					return x === 0 && y === 0 ? 1 : y / x
				})))
				row(scenario, metric, per_round_ratios, median(a.flat()), median(b.flat()))
			}
		}
		if (idle.base.length) {
			row(options.idle, 'idle ms/s', idle.base.map((x, i) => idle.candidate[i] / x), median(idle.base), median(idle.candidate))
		}
		if (options.json) {
			writeFileSync(options.json, JSON.stringify({ options, base: base.sha, candidate: candidate.sha, samples, idle, report }, null, '\t'))
		}
	} finally {
		await browser.close()
	}
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	main().catch(error => { console.error(error); process.exit(1) })
}
