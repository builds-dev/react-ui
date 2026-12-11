import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import * as esbuild from 'esbuild'
import {
	ensure_flavor,
	find_tests,
	flavor_plugin,
	local,
	page_build_options,
	parse_arguments,
	root,
	test_components_plugin
} from './tools.js'

/*
	Serves the given tests, or debug pages (`*.x.jsx`), for a browser, rebuilds them when a file changes, and reloads the page.
	Nothing they render is unmounted, so it can be inspected.

		npm run debug -- [--port=10001] [--react=19|18|preact] pattern...

	e.g. `npm run debug -- test/expand.x.jsx`, then open http://localhost:10001.
*/

const { options, rest } = parse_arguments(process.argv.slice(2))
const port = Number(options.port || 10001)
const flavor = options.react || '19'

const files = find_tests(rest)
ensure_flavor(flavor)

const directory = join(local, 'build/debug')
mkdirSync(directory, { recursive: true })
writeFileSync(join(directory, 'index.html'), '<!doctype html>\n<html>\n<head><meta charset="utf-8"></head>\n<body><script src="./app.js"></script></body>\n</html>\n')

const context = await esbuild.context({
	...page_build_options({ run: 'debug' }),
	entryPoints: [ join(root, 'test/test.js') ],
	outfile: join(directory, 'app.js'),
	sourcemap: 'inline',
	// Reloads the page when esbuild has rebuilt it.
	banner: { js: `new EventSource('/esbuild').addEventListener('change', () => location.reload());` },
	plugins: [ test_components_plugin(files), flavor_plugin(flavor) ]
})
await context.watch()
await context.serve({ servedir: directory, port })
console.log(`serving ${files.join(', ')} at http://localhost:${port}`)
