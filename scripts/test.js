import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
	browser_names,
	bundle_tests,
	ensure_flavor,
	find_tests,
	flavors,
	local,
	parse_arguments,
	use_local_browsers
} from './tools.js'

/*
	Runs the tests in browsers.

		npm test [-- [--browsers=chromium,firefox,webkit] [--react=19,18,preact|all] [--verbose] [--console] [pattern...]]

	`pattern` is a test file, a directory, or a glob (see `find_tests`); with none, every test.
	`--verbose` prints each test as it starts, and `--console` what the page logs.
	By default the tests are run with React 19 in Chromium, Firefox and WebKit, which are Playwright's builds, in `local/browsers`.
	The first run of a browser or of React 18 fetches it into `local/`.
*/

const { options, rest } = parse_arguments(process.argv.slice(2))
const browsers = (options.browsers || browser_names.join(',')).split(',')
const react = options.react === 'all' ? flavors : (options.react || '19').split(',')
const verbose = Boolean(options.verbose)
const show_console = Boolean(options.console)

for (const name of browsers) {
	if (!browser_names.includes(name)) {
		throw new Error(`unknown browser: ${name} (one of ${browser_names.join(', ')})`)
	}
}

const files = find_tests(rest)
if (files.length === 0) {
	console.error('no tests')
	process.exit(1)
}

use_local_browsers(browsers)
const playwright = await import('playwright-core')

const flavor_name = flavor => flavor === 'preact' ? 'Preact' : `React ${flavor}`

// Runs the bundled tests in a page of the given browser, and resolves to the outcome.
const run = async (browser_name, bundle, label) => {
	const browser = await playwright[browser_name].launch({ headless: true })
	const started = Date.now()
	try {
		const page = await browser.newPage()
		let current
		let passed = 0
		let resolve
		const outcome = new Promise(x => { resolve = x })
		await page.exposeFunction('__report', event => {
			if (event.type === 'start') {
				if (current) {
					++passed
				}
				current = event
				if (verbose) {
					console.log(`  ${label}: ${event.suite_name}: ${event.test_name}`)
				}
			} else if (event.type === 'fail') {
				resolve({ ok: false, passed, failure: event })
			} else if (event.type === 'done') {
				resolve({ ok: true, passed: passed + (current ? 1 : 0) })
			}
		})
		if (show_console) {
			page.on('console', message => console.log(`  ${label}: [${message.type()}] ${message.text()}`))
		}
		page.on('pageerror', error => resolve({ ok: false, passed, failure: { ...current, message: String(error.stack || error) } }))
		page.on('crash', () => resolve({ ok: false, passed, failure: { ...current, message: 'the page crashed' } }))
		const timeout = new Promise(resolve =>
			setTimeout(() => resolve({ ok: false, passed, failure: { ...current, message: 'timed out' } }), 10 * 60 * 1000).unref()
		)
		await page.route('http://localhost:4173/**', route => route.fulfill(
			route.request().url().endsWith('/app.js')
				? { contentType: 'text/javascript', body: bundle }
				: { contentType: 'text/html', body: '<!doctype html><html><head><meta charset="utf-8"></head><body><script src="/app.js"></script></body></html>' }
		))
		await page.goto('http://localhost:4173/')
		const result = await Promise.race([ outcome, timeout ])
		return { ...result, seconds: (Date.now() - started) / 1000, version: browser.version() }
	} finally {
		await browser.close()
	}
}

let failed = false
for (const flavor of react) {
	ensure_flavor(flavor)
	const outfile = join(local, 'build/test', flavor, 'app.js')
	await bundle_tests({ files, flavor, run: 'test', outfile })
	const bundle = readFileSync(outfile, 'utf8')
	for (const browser_name of browsers) {
		const label = `${flavor_name(flavor)}, ${browser_name}`
		const result = await run(browser_name, bundle, label)
		const summary = `${label} ${result.version}: ${result.passed} of ${files.length} passed (${result.seconds.toFixed(1)} s)`
		if (result.ok) {
			console.log(summary)
		} else {
			failed = true
			const { suite_name, test_name, message, operator, details } = result.failure
			console.log(`${summary}\n  FAILED ${suite_name}: ${test_name}\n  ${message}${operator ? `\n  ${operator}` : ''}${details ? `\n${details}` : ''}`)
		}
	}
}

process.exit(failed ? 1 : 0)
