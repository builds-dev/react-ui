import React from 'react'
import { flushSync } from 'react-dom'
import { mount_to_body } from '../src/index.js'
import { scenarios } from './scenarios.jsx'

/*
	Runs in the browser. For a scenario, repeats this sequence and times each step:
		mount          render the scenario into a new root
		update_leaf    change the state of one leaf deep in the tree (the median of 9, after 2 that are not timed)
		rerender       render the root again with a new `tick` (nothing in the tree depends on it)
		unmount
	Updates of the leaf come before re-renders of the root: a version that re-renders the whole tree leaves React's fibers freshly allocated, and in the order React walks them,
	which makes the next small update faster for reasons that have nothing to do with the update (about twice as fast, for one leaf among 600 rows).
	Each step is timed in two parts:
		script   the synchronous React render and commit (`flushSync`), including effects
		layout   the style and layout the browser then has to do (forced by reading a layout property)
	Garbage is collected before each step, so that a step does not pay for collecting the garbage of an earlier one
	(a version that allocates less in one step would otherwise appear to be slower in the next).
*/

let toggle_leaf
const set_leaf = f => { toggle_leaf = f }

const force_layout = () => document.body.getBoundingClientRect().height

const timed = f => {
	const t0 = performance.now()
	flushSync(f)
	const t1 = performance.now()
	force_layout()
	const t2 = performance.now()
	return { script: t1 - t0, layout: t2 - t1 }
}

const next_task = () => new Promise(resolve => {
	const channel = new MessageChannel()
	channel.port1.onmessage = resolve
	channel.port2.postMessage(null)
})

const median = xs => [ ...xs ].sort((a, b) => a - b)[xs.length >> 1]

const toggle_leaf_untimed = () => {
	flushSync(() => toggle_leaf())
	force_layout()
}

const frame = () => new Promise(resolve => requestAnimationFrame(() => resolve()))

const collect = () => { globalThis.gc && globalThis.gc() }

const run_sequence = async (name, rerenders) => {
	const Scenario = scenarios[name]
	const App = ({ tick }) => <Scenario tick={tick} set_leaf={set_leaf}/>
	collect()
	await next_task()
	const heap_before = performance.memory ? performance.memory.usedJSHeapSize : 0
	let mounted
	const result = {}
	result.mount = timed(() => {
		mounted = mount_to_body ({}) (App)
		mounted.render({ tick: 0 })
	})
	// Work scheduled by effects (e.g. the `Stack` rendering `ascended` relatives) runs in later tasks.
	await next_task()
	await frame()
	await next_task()
	collect()
	result.heap = { retained: performance.memory ? (performance.memory.usedJSHeapSize - heap_before) / 1024 : 0 }
	// The first updates after mounting include one-time costs (e.g. React creating the alternates of fibers that have not been rendered since),
	// and each takes about 0.1ms, so this is the median of several after two that are not timed.
	collect()
	toggle_leaf_untimed()
	toggle_leaf_untimed()
	const updates = []
	for (let i = 0; i < 9; ++i) {
		updates.push(timed(() => toggle_leaf()))
	}
	result.update_leaf = {
		script: median(updates.map(t => t.script)),
		layout: median(updates.map(t => t.layout))
	}
	const rerender = { script: 0, layout: 0 }
	collect()
	for (let i = 1; i <= rerenders; ++i) {
		const t = timed(() => mounted.render({ tick: i }))
		rerender.script += t.script / rerenders
		rerender.layout += t.layout / rerenders
	}
	result.rerender = rerender
	await next_task()
	collect()
	result.unmount = timed(() => mounted.unmount())
	await next_task()
	return result
}

window.__bench = {
	scenarios: Object.keys(scenarios),
	// One sequence; the runner alternates sequences between the versions it compares.
	run_one: ({ name, rerenders = 5 }) => run_sequence(name, rerenders),
	run: async ({ name, iterations, warmup, rerenders = 5 }) => {
		const samples = []
		for (let i = 0; i < warmup + iterations; ++i) {
			const result = await run_sequence(name, rerenders)
			if (i >= warmup) {
				samples.push(result)
			}
		}
		return samples
	},
	// For investigating the cost of updates: a full sequence's mount and re-renders, then `count` updates of the leaf, timed together.
	many_updates: async ({ name, count = 300 }) => {
		const Scenario = scenarios[name]
		const App = ({ tick }) => <Scenario tick={tick} set_leaf={set_leaf}/>
		collect()
		const mounted = mount_to_body ({}) (App)
		timed(() => mounted.render({ tick: 0 }))
		await next_task()
		await frame()
		await next_task()
		collect()
		for (let i = 1; i <= 5; ++i) {
			timed(() => mounted.render({ tick: i }))
		}
		collect()
		const t0 = performance.now()
		for (let i = 0; i < count; ++i) {
			flushSync(() => toggle_leaf())
		}
		const t1 = performance.now()
		flushSync(() => mounted.unmount())
		return (t1 - t0) / count
	},
	// Main-thread cost while idle with the scenario mounted, e.g. from `ascended` relatives following their origin every frame.
	mount_idle: async name => {
		const Scenario = scenarios[name]
		const mounted = mount_to_body ({}) (() => <Scenario tick={0} set_leaf={set_leaf}/>)
		flushSync(() => mounted.render())
		for (let i = 0; i < 10; ++i) {
			await frame()
		}
		window.__bench.unmount_idle = () => mounted.unmount()
	}
}
