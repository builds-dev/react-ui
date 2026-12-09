import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as esbuild from 'esbuild'

/*
	What the scripts share.
	Everything they need other than node and npm, and everything they write, is in `local/` (gitignored) or `node_modules/`,
	and what is not there yet is fetched the first time it is needed.
*/

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const local = join(root, 'local')

// Arguments `--name=value` or `--name` (true), and the others in order.
export const parse_arguments = argv => {
	const options = {}
	const rest = []
	for (const argument of argv) {
		const match = /^--([^=]+)(?:=(.*))?$/.exec(argument)
		if (match) {
			options[match[1]] = match[2] === undefined ? true : match[2]
		} else {
			rest.push(argument)
		}
	}
	return { options, rest }
}

/*
	Browsers are Playwright's builds of Chromium, Firefox and WebKit, in `local/browsers`.
	This must be called before `playwright-core` is imported, which reads where its browsers are when it is loaded.
	Browsers' temporary files (profiles) are in `local/tmp`.
*/
export const browser_names = [ 'chromium', 'firefox', 'webkit' ]

export const use_local_browsers = names => {
	process.env.PLAYWRIGHT_BROWSERS_PATH = join(local, 'browsers')
	process.env.TMPDIR = join(local, 'tmp')
	mkdirSync(process.env.TMPDIR, { recursive: true })
	// `install` fetches only the browsers that are not there yet, and of Chromium only its headless shell, which is all that runs here. Its warning about the system's libraries is left to `provide_webkit_libraries`.
	const result = spawnSync(process.execPath, [ join(root, 'node_modules/playwright-core/cli.js'), 'install', '--only-shell', ...names ], {
		env: { ...process.env, PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS: '1' },
		stdio: [ 'ignore', 'inherit', 'pipe' ],
		encoding: 'utf8'
	})
	process.stderr.write(result.stderr.split('\n').filter(line => !line.startsWith('Skipping host requirements validation')).join('\n'))
	if (result.status !== 0) {
		throw new Error(`could not install the browsers: ${names.join(', ')}`)
	}
	if (names.includes('webkit')) {
		provide_webkit_libraries()
	}
}

/*
	Playwright's WebKit for Linux uses some of the system's libraries, which a system may not have (Ubuntu 26.04 lacks libavif and libmanette).
	Those `ldd` finds missing are taken from the system's package archive with apt, where there is apt (Debian, Ubuntu): their packages are downloaded, not installed,
	and the libraries in them are put in the WebKit build's own library directory, `sys/lib`, which WebKit is run with, in `local/browsers`.
	A library's package is named as Debian names packages of shared libraries (libavif.so.16: libavif16, libgav1.so.2: libgav1-2),
	and libraries those need that are missing too are taken the same way.
*/
const debian_package = soname => {
	const match = /^(.+)\.so\.(\d+)/.exec(soname)
	return match && (match[1] + (/\d$/.test(match[1]) ? '-' : '') + match[2]).toLowerCase()
}

const missing_libraries = build => {
	const environment = { ...process.env, LD_LIBRARY_PATH: `${join(build, 'lib')}:${join(build, 'sys/lib')}` }
	const files = [ 'bin', 'lib', 'sys/lib' ]
		.flatMap(dir => existsSync(join(build, dir)) ? readdirSync(join(build, dir)).map(name => join(build, dir, name)) : [])
		.filter(file => existsSync(file) && statSync(file).isFile())
	const missing = new Set()
	for (const file of files) {
		const { stdout } = spawnSync('ldd', [ file ], { env: environment, encoding: 'utf8' })
		for (const match of (stdout || '').matchAll(/^\s*(\S+) => not found/gm)) {
			missing.add(match[1])
		}
	}
	return [ ...missing ]
}

const provide_webkit_libraries = () => {
	if (process.platform !== 'linux') {
		return
	}
	const browsers = join(local, 'browsers')
	const builds = readdirSync(browsers)
		.filter(name => name.startsWith('webkit-'))
		.flatMap(name => [ 'minibrowser-wpe', 'minibrowser-gtk' ].map(build => join(browsers, name, build)))
		.filter(build => existsSync(join(build, 'bin')))
	for (const build of builds) {
		const tried = new Set()
		for (;;) {
			const missing = missing_libraries(build)
			if (missing.length === 0) {
				break
			}
			const packages = [ ...new Set(missing.map(debian_package).filter(name => name && !tried.has(name))) ]
			if (packages.length === 0 || spawnSync('apt-get', [ '--version' ]).status !== 0) {
				console.warn(`WebKit can not find these libraries, and they could not be taken from the system's package archive: ${missing.join(', ')}`)
				break
			}
			const directory = join(local, 'tmp', 'webkit-libraries')
			rmSync(directory, { recursive: true, force: true })
			mkdirSync(directory, { recursive: true })
			for (const name of packages) {
				tried.add(name)
				spawnSync('apt-get', [ 'download', name ], { cwd: directory, stdio: 'ignore' })
			}
			const sys_lib = join(build, 'sys/lib')
			mkdirSync(sys_lib, { recursive: true })
			for (const deb of readdirSync(directory).filter(name => name.endsWith('.deb'))) {
				const extracted = join(directory, deb.slice(0, -4))
				spawnSync('dpkg-deb', [ '-x', join(directory, deb), extracted ])
				for (const lib of [ 'usr/lib', 'lib' ].flatMap(dir => existsSync(join(extracted, dir)) ? readdirSync(join(extracted, dir)).map(x => join(extracted, dir, x)) : [])) {
					if (statSync(lib).isDirectory()) {
						for (const file of readdirSync(lib).filter(name => /\.so(\.|$)/.test(name))) {
							rmSync(join(sys_lib, file), { force: true })
							cpSync(join(lib, file), join(sys_lib, file), { verbatimSymlinks: true })
						}
					}
				}
				console.log(`WebKit: took the libraries of ${deb.split('_')[0]} from the system's package archive, into ${relative(root, sys_lib)}`)
			}
		}
	}
}

/*
	The React the tests are run with:
		19      React 19, from `node_modules`
		18      React 18, in `local/flavors/react-18`, installed there the first time it is needed (it can not be in `node_modules` beside React 19)
		preact  Preact, through `preact/compat`, from `node_modules`
*/
export const flavors = [ '19', '18', 'preact' ]

const react_18 = { react: '18.3.1', 'react-dom': '18.3.1' }
const flavor_directory = flavor => join(local, 'flavors', `react-${flavor}`)

export const ensure_flavor = flavor => {
	if (!flavors.includes(flavor)) {
		throw new Error(`unknown React: ${flavor} (one of ${flavors.join(', ')})`)
	}
	if (flavor !== '18') {
		return
	}
	const directory = flavor_directory(flavor)
	if (existsSync(join(directory, 'node_modules/react-dom/package.json'))) {
		return
	}
	mkdirSync(directory, { recursive: true })
	writeFileSync(join(directory, 'package.json'), JSON.stringify({ private: true, dependencies: react_18 }, null, '\t') + '\n')
	const result = spawnSync('npm', [ 'install', '--no-audit', '--no-fund' ], { cwd: directory, stdio: 'inherit' })
	if (result.status !== 0) {
		throw new Error('could not install React 18')
	}
}

const preact_react = `
	export * from 'preact/compat'
	export { default } from 'preact/compat'
	export { act } from 'preact/test-utils'
`

const preact_aliases = {
	'react-dom': 'preact/compat',
	'react-dom/client': 'preact/compat/client',
	'react-dom/test-utils': 'preact/compat/test-utils',
	'react/jsx-runtime': 'preact/jsx-runtime'
}

// Resolves `react` and `react-dom` to the given flavor.
export const flavor_plugin = flavor => ({
	name: 'flavor',
	setup (build) {
		if (flavor === '19') {
			return
		}
		build.onResolve({ filter: /^react(-dom)?(\/.*)?$/ }, args => {
			if (args.pluginData === 'flavor') {
				return
			}
			if (flavor === '18') {
				return build.resolve(args.path, { kind: args.kind, resolveDir: flavor_directory(flavor), pluginData: 'flavor' })
			}
			if (args.path === 'react') {
				return { path: 'react', namespace: 'preact-react' }
			}
			if (preact_aliases[args.path]) {
				return build.resolve(preact_aliases[args.path], { kind: args.kind, resolveDir: root, pluginData: 'flavor' })
			}
			return { errors: [ { text: `${args.path} has no Preact equivalent here` } ] }
		})
		build.onLoad({ filter: /.*/, namespace: 'preact-react' }, () => ({ contents: preact_react, resolveDir: root }))
	}
})

// Files under `directory` (relative to the root, with `/`), recursively, without `node_modules` and `local`.
const list_files = directory => {
	const out = []
	const walk = dir => {
		for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
			const path = dir ? `${dir}/${entry.name}` : entry.name
			if (entry.isDirectory()) {
				if (entry.name !== 'node_modules' && entry.name !== 'local' && !entry.name.startsWith('.')) {
					walk(path)
				}
			} else {
				out.push(path)
			}
		}
	}
	if (existsSync(join(root, directory))) {
		walk(directory)
	}
	return out
}

// `*` matches within a path segment, `**/` any number of segments, and `{a,b}` either.
const glob_to_regex = glob => {
	let source = ''
	for (let i = 0; i < glob.length; ++i) {
		const c = glob[i]
		if (glob.startsWith('**/', i)) {
			source += '(?:.*/)?'
			i += 2
		} else if (c === '*') {
			source += '[^/]*'
		} else if (c === '{') {
			const end = glob.indexOf('}', i)
			source += '(?:' + glob.slice(i + 1, end).split(',').map(x => x.replace(/[.+^$()|[\]\\]/g, '\\$&')).join('|') + ')'
			i = end
		} else {
			source += c.replace(/[.+?^$()|[\]\\]/g, '\\$&')
		}
	}
	return new RegExp('^' + source + '$')
}

/*
	The test files that `patterns` name, sorted: each pattern is a file, a directory (its `*.test.jsx` files), or a glob, relative to the root.
	With no patterns, every `*.test.jsx` and `*.spec.jsx` file in `src`, `test` and `tests`.
*/
export const find_tests = patterns => {
	const normalize = pattern => relative(root, resolve(root, pattern)).split(sep).join('/')
	const all = [ 'src', 'test', 'tests' ].flatMap(list_files)
	const is_test = path => /\.(spec|test)\.jsx$/.test(path)
	if (patterns.length === 0) {
		return all.filter(is_test).sort()
	}
	const found = new Set()
	for (const pattern of patterns) {
		const path = normalize(pattern)
		if (/[*{]/.test(path)) {
			const regex = glob_to_regex(path)
			all.filter(x => regex.test(x)).forEach(x => found.add(x))
		} else if (existsSync(join(root, path)) && statSync(join(root, path)).isDirectory()) {
			list_files(path).filter(is_test).forEach(x => found.add(x))
		} else if (existsSync(join(root, path))) {
			found.add(path)
		} else {
			throw new Error(`no such test file or directory: ${pattern}`)
		}
	}
	return [ ...found ].sort()
}

// Provides `test-components` to `test/test.js`: the given test files, as `{ path, run }`.
export const test_components_plugin = files => ({
	name: 'test-components',
	setup (build) {
		build.onResolve({ filter: /^test-components$/ }, () => ({ path: 'test-components', namespace: 'test-components' }))
		build.onLoad({ filter: /.*/, namespace: 'test-components' }, () => ({
			contents: files.map((file, i) => `import test_${i} from ${JSON.stringify(join(root, file))}`).join('\n')
				+ `\nexport default [${files.map((file, i) => `{ path: ${JSON.stringify('./' + file)}, run: test_${i} }`).join(', ')}]\n`,
			resolveDir: root
		}))
	}
})

// esbuild options for bundling code that runs in a page: JSX in `.jsx` files, as `React.createElement`, and `process.env` values the code reads.
export const page_build_options = ({ run, node_env = 'development' }) => ({
	bundle: true,
	format: 'iife',
	platform: 'browser',
	target: 'es2022',
	jsx: 'transform',
	define: {
		'process.env.NODE_ENV': JSON.stringify(node_env),
		'process.env.RUN': JSON.stringify(run)
	},
	logLevel: 'warning'
})

export const bundle_tests = ({ files, flavor, run, outfile }) =>
	esbuild.build({
		...page_build_options({ run }),
		entryPoints: [ join(root, 'test/test.js') ],
		outfile,
		sourcemap: 'inline',
		plugins: [ test_components_plugin(files), flavor_plugin(flavor) ]
	})
