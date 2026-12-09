import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { build, launch, open, prepare } from './run.js'

/*
	Checks that two versions of the library produce identical documents for random trees and random changes to them (see `equivalence.jsx`).

		npm run equivalence -- [--base=REF|DIR] [--candidate=REF|DIR|worktree] [--seeds=N] [--first=N] [--steps=N] [--depth=N] [--classes=computed]

	Prints the first difference for each seed that differs.
	`--classes=computed` compares the values that the library's own classes give to the properties they set, rather than the names of the classes,
	for comparing versions whose classes are named differently (e.g. before and after `src/style_sheet.js`).
*/

const { values: options } = parseArgs({
	options: {
		base: { type: 'string', default: 'HEAD' },
		candidate: { type: 'string', default: 'worktree' },
		seeds: { type: 'string', default: '200' },
		first: { type: 'string', default: '1' },
		steps: { type: 'string', default: '5' },
		depth: { type: 'string', default: '3' },
		parallel: { type: 'string', default: '4' },
		cpus: { type: 'string' },
		classes: { type: 'string', default: 'names' }
	},
	strict: false
})

const input = 'bench/equivalence.jsx'

const first_difference = (a, b) => {
	const la = a.split('\n')
	const lb = b.split('\n')
	for (let i = 0; i < Math.max(la.length, lb.length); ++i) {
		if (la[i] !== lb[i]) {
			const context = from => from.slice(Math.max(0, i - 3), i + 3).map((line, j) => (Math.max(0, i - 3) + j === i ? '> ' : '  ') + line).join('\n')
			return `line ${i + 1}\n--- base\n${context(la)}\n--- candidate\n${context(lb)}`
		}
	}
}

const main = async () => {
	const variants = [ prepare('base', options.base), prepare('candidate', options.candidate) ]
	const bundles = await Promise.all(variants.map(variant => build(variant, input)))
	const browser = await launch(options.cpus)
	const first = Number(options.first)
	const seeds = Array.from({ length: Number(options.seeds) }, (_, i) => first + i)
	let differing = 0
	let intermittent = 0
	let compared = 0
	try {
		const worker = async () => {
			const pages = await Promise.all(bundles.map(bundle => open(browser, bundle, '__equivalence')))
			while (seeds.length) {
				const seed = seeds.shift()
				for (const [ stack, distribute, scrollbars ] of [ [ false, false, false ], [ true, false, false ], [ false, true, false ], [ false, false, true ] ]) {
					const params = { seed, steps: Number(options.steps), depth: Number(options.depth), stack, distribute, scrollbars, classes: options.classes }
					const run = () => Promise.all(pages.map(page => page.evaluate(params => window.__equivalence.run(params), params)))
					const [ a, b ] = await run()
					compared += a.length
					const step = a.findIndex((x, i) => x !== b[i])
					if (step !== -1 || a.length !== b.length) {
						/*
							The order of relatives in a `Stack` can depend on timing (see the notes in `equivalence.jsx`),
							so a difference only counts if it happens every time.
						*/
						let matches = 0
						for (let i = 0; i < 4; ++i) {
							const [ x, y ] = await run()
							if (x.every((snapshot, j) => snapshot === y[j])) {
								++matches
							}
						}
						const label = matches ? `intermittent (matched in ${matches} of 4 reruns)` : 'CONSISTENT'
						if (matches) {
							++intermittent
						} else {
							++differing
						}
						console.log(`seed ${seed}${stack ? ' (in a Stack)' : ''}${distribute ? ' (heights distributed by script)' : ''}${scrollbars ? ' (scrollbars replaced)' : ''} differs at step ${step}, ${label}: ${first_difference(a[step] || '', b[step] || '')}\n`)
					}
				}
			}
			await Promise.all(pages.map(page => page.close()))
		}
		await Promise.all(Array.from({ length: Number(options.parallel) }, worker))
	} finally {
		await browser.close()
	}
	console.log(`${compared} snapshots compared (${options.seeds} seeds × 4 modes × ${Number(options.steps) + 2}): ${differing} runs differ consistently, ${intermittent} intermittently`)
	process.exit(differing ? 1 : 0)
}

main().catch(error => { console.error(error); process.exit(1) })
