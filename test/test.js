import tests from 'test-components'
import { act } from './util.js'

/*
	Runs each test in turn. A test mounts something, makes its assertions, and returns a function that unmounts it.
	`test-components` is the list of tests, as `{ path, run }`, which `scripts/test.js` and `scripts/debug.js` provide.
	They also provide `globalThis.__report`, which is given each test as it starts, a failure, and the end.
	In debug mode, nothing is unmounted, so that what the tests render can be inspected.
	The first failure ends the run, because the failing test is left mounted.
*/

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const keep_alive = process.env.RUN === 'debug'
const report = globalThis.__report || (() => {})

const base_name = (path, extension) => {
	const name = path.split('/').pop()
	return name.endsWith(extension) ? name.slice(0, -extension.length) : name
}

const run = async () => {
	for (const { path, run } of tests) {
		const test_name = base_name(path, '.test.jsx').split('_').join(' ')
		const suite_name = path.split('/').slice(-2, -1)[0]
		console.log(`${suite_name}: ${test_name}`)
		report({ type: 'start', suite_name, test_name })
		try {
			const unmount = await run()
			keep_alive || await act(unmount)
		} catch (error) {
			report({
				type: 'fail',
				suite_name,
				test_name,
				message: String(error && error.message),
				operator: error && error.operator,
				details: error && error.details,
				stack: error && error.stack
			})
			throw error
		}
	}
	report({ type: 'done' })
}

run()
