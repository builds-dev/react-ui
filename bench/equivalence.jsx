import React, { memo } from 'react'
import { flushSync } from 'react-dom'
import {
	Box,
	Column,
	Row,
	Stack,
	align,
	content,
	edges,
	expand,
	fill,
	grow,
	mount_to_body,
	overflow,
	px,
	ratio
} from '../src/index.js'
import { override_max_content_height_support } from '../src/layout.js'
import { override_platform_scrollbar_thickness } from '../src/Scrollbar.jsx'

/*
	Differential test: renders random trees and random sequences of changes to them, and serializes the document after each step,
	so that two versions of the library can be compared for identical output (see `equivalence.js`).

	A tree is described by plain data (a spec), and every value given to the library is constructed while rendering,
	the way application code writes it inline (`fill ({ factor: 2 })`, `overflow.scroll_y ()`, `align.start ({ gap: 4 })`),
	so a re-render with an unchanged spec gives the library equal but not identical values.

	A change copies the path to each changed node and keeps every other spec object, and some nodes are rendered through `React.memo`,
	so a subtree that did not change is skipped by React, unless the library tells it otherwise (e.g. through context, when its parent's lengths change).

	Known timing dependence (of the library, not of this test): the order of `ascended` and `descended` relatives in a `Stack` can differ from run to run.
	During the first commit of a `Stack`, boxes register in the order of their effects (children before parents), and after it in document order (parents before children),
	and which of those a box gets can depend on when React renders updates relative to animation frames, when relatives are nested.
	`equivalence.js` reruns a seed that differs, and only reports a difference that happens every time as consistent.

	A snapshot records every element and text node: tag, class, each inline style declaration, other attributes, its rectangle, scroll size,
	and an id that is new whenever an element is created, so that a version that recreates a node where the other keeps it is seen to differ.
*/

const make_random = seed => {
	let s = seed >>> 0 || 1
	const next = () => {
		// xorshift32
		s ^= s << 13; s >>>= 0
		s ^= s >>> 17
		s ^= s << 5; s >>>= 0
		return s / 2 ** 32
	}
	const int = n => Math.floor(next() * n)
	const pick = xs => xs[int(xs.length)]
	const chance = p => next() < p
	return { next, int, pick, chance }
}

// Each describes a value as data. `value` constructs it.
const length_specs = [
	undefined,
	{ t: 'num', v: 0 }, { t: 'num', v: 30 }, { t: 'num', v: 75 }, { t: 'num', v: 140 },
	{ t: 'px', v: 50 },
	{ t: 'ratio', v: 0.5 }, { t: 'ratio', v: 1 }, { t: 'ratio', v: 1.5 },
	{ t: 'content' },
	{ t: 'grow' }, { t: 'growf', f: 0 }, { t: 'growf', f: 2 },
	{ t: 'fill' }, { t: 'fillf', f: 2 }, { t: 'fillf', f: 0 }, { t: 'fillm', m: 40 }, { t: 'fillm', m: { ratio: 0.5 } }, { t: 'fillfm', f: 3, m: 200 },
	{ t: 'expand' }, { t: 'expandf', f: 2 }, { t: 'expandf', f: 0.5 }, { t: 'expandf', f: 0 }
]

const length_value = x => {
	if (!x) return undefined
	switch (x.t) {
		case 'num': return x.v
		case 'px': return px(x.v)
		case 'ratio': return ratio(x.v)
		case 'content': return content
		case 'grow': return grow
		case 'growf': return grow ({ factor: x.f })
		case 'fill': return fill
		case 'fillf': return fill ({ factor: x.f })
		case 'fillm': return fill ({ maximum: typeof x.m === 'number' ? x.m : ratio(x.m.ratio) })
		case 'fillfm': return fill ({ factor: x.f, maximum: x.m })
		case 'expand': return expand
		case 'expandf': return expand ({ factor: x.f })
	}
}

const layout_specs = [
	undefined,
	{ a: 'start' }, { a: 'center' }, { a: 'end' },
	{ a: 'space_around' }, { a: 'space_between' }, { a: 'space_evenly' },
	{ a: 'start', gap: 4 }, { a: 'center', gap: 10 }, { a: 'end', gap: 2 }
]

const layout_value = x => !x ? undefined : x.gap === undefined ? align[x.a] : align[x.a] ({ gap: x.gap })

const overflow_specs = [
	undefined, undefined, undefined,
	{ o: 'clip' }, { o: 'clip_x' }, { o: 'clip_y' }, { o: 'visible' },
	{ o: 'scroll' }, { o: 'scroll', overscroll: { x: 'contain' } },
	{ o: 'scroll_x' }, { o: 'scroll_x', overscroll: 'none' },
	{ o: 'scroll_y' }, { o: 'scroll_y', overscroll: 'contain' }
]

const overflow_value = x => {
	if (!x) return undefined
	if (x.o === 'scroll' || x.o === 'scroll_x' || x.o === 'scroll_y') {
		return x.overscroll ? overflow[x.o] ({ overscroll: x.overscroll }) : overflow[x.o] ()
	}
	return overflow[x.o]
}

const padding_specs = [
	undefined, undefined,
	{ p: 'all', n: 3 }, { p: 'all', n: 8 }, { p: 'x', n: 5 }, { p: 'y', n: 6 }, { p: 'xy', a: 2, b: 7 }, { p: 'obj', left: 4, top: 1 }
]

const padding_value = x => {
	if (!x) return undefined
	switch (x.p) {
		case 'all': return edges (x.n)
		case 'x': return edges.x (x.n)
		case 'y': return edges.y (x.n)
		case 'xy': return edges.xy (x.a) (x.b)
		case 'obj': return { left: x.left, top: x.top }
	}
}

const anchor_specs = [ undefined, [ 0, 0 ], [ 0.5, 0.5 ], [ 1, 0 ], [ 0, 1 ], [ 0.25, 0.75 ] ]

const colors = [ '#e0c8b0', '#b0d0e0', '#c8b8e0', '#e0b0c0', '#b8e0b0', '#e0e0a0' ]

const texts = [ 'a', 'text', 'some words that wrap when the box is narrow', '12345', '' ]

const components = { Box, Column, Row }

const random_props = (random, is_relative) => {
	const props = {
		height: random.pick(length_specs),
		width: random.pick(length_specs),
		layout_x: random.chance(0.6) ? random.pick(layout_specs) : undefined,
		layout_y: random.chance(0.6) ? random.pick(layout_specs) : undefined,
		padding: random.pick(padding_specs),
		overflow: random.pick(overflow_specs),
		color: random.int(colors.length),
		class_name: random.chance(0.2) ? 'c' + random.int(3) : undefined,
		tag: random.chance(0.1) ? 'section' : undefined,
		title: random.chance(0.1) ? 't' + random.int(5) : undefined,
		offset_x: random.chance(0.1) ? random.pick([ 0, 5, -3 ]) : undefined,
		offset_y: random.chance(0.1) ? random.pick([ 0, 4, -6 ]) : undefined
	}
	if (is_relative) {
		props.anchor_x = random.pick(anchor_specs)
		props.anchor_y = random.pick(anchor_specs)
	}
	return props
}

let next_id = 0

const random_node = (random, depth, is_relative = false) => {
	const node = {
		id: next_id++,
		component: random.pick([ 'Box', 'Column', 'Row', 'Row', 'Column' ]),
		props: random_props(random, is_relative),
		memo: random.chance(0.3),
		children: [],
		relatives: {}
	}
	const count = depth <= 0 ? 0 : random.int(node.component === 'Box' ? 2 : 5)
	for (let i = 0; i < count; ++i) {
		node.children.push(random.chance(0.25) ? { text: random.pick(texts) } : random_node(random, depth - 1))
	}
	if (node.children.length === 0 && random.chance(0.6)) {
		node.children.push({ text: random.pick(texts) })
	}
	if (depth > 0 && random.chance(0.25)) {
		for (const kind of [ 'background', 'foreground', 'ascended', 'descended' ]) {
			if (random.chance(0.35)) {
				node.relatives[kind] = Array.from({ length: 1 + random.int(2) }, () => random_node(random, Math.min(1, depth - 1), true))
			}
		}
	}
	return node
}

// A copy of `node` with some changes, which shares the spec objects of every subtree in which nothing changed.
const mutate = (random, node, rate) => {
	if (node.text !== undefined) {
		return random.chance(rate / 2) ? { text: random.pick(texts) } : node
	}
	let changed = false
	let props = node.props
	if (random.chance(rate)) {
		props = { ...props }
		const keys = Object.keys(random_props(random, node.props.anchor_x !== undefined || 'anchor_x' in node.props))
		const changes = 1 + random.int(3)
		const fresh = random_props(random, 'anchor_x' in node.props)
		for (let i = 0; i < changes; ++i) {
			const key = random.pick(keys)
			props[key] = fresh[key]
		}
		changed = true
	}
	let children = node.children.map(child => {
		const next = mutate(random, child, rate)
		changed = changed || next !== child
		return next
	})
	if (random.chance(rate / 3)) {
		children = random.chance(0.5) && children.length
			? children.slice(0, -1)
			: [ ...children, random.chance(0.3) ? { text: random.pick(texts) } : random_node(random, 1) ]
		changed = true
	}
	let relatives = node.relatives
	for (const kind of [ 'background', 'foreground', 'ascended', 'descended' ]) {
		const list = node.relatives[kind]
		if (random.chance(rate / 4)) {
			relatives = { ...relatives, [kind]: list ? undefined : [ random_node(random, 0, true) ] }
			changed = true
		} else if (list) {
			const next = list.map(x => mutate(random, x, rate))
			if (next.some((x, i) => x !== list[i])) {
				relatives = { ...relatives, [kind]: next }
				changed = true
			}
		}
	}
	return changed ? { ...node, props, children, relatives } : node
}

const render_relatives = list => list && list.map(spec => <Node_or_memo key={spec.id} spec={spec}/>)

const Node = ({ spec }) => {
	const Component = components[spec.component]
	const p = spec.props
	return (
		<Component
			anchor_x={p.anchor_x && [ ...p.anchor_x ]}
			anchor_y={p.anchor_y && [ ...p.anchor_y ]}
			height={length_value(p.height)}
			width={length_value(p.width)}
			layout_x={layout_value(p.layout_x)}
			layout_y={layout_value(p.layout_y)}
			padding={padding_value(p.padding)}
			overflow={overflow_value(p.overflow)}
			offset_x={p.offset_x}
			offset_y={p.offset_y}
			class_name={p.class_name}
			tag={p.tag}
			element_props={p.title ? { title: p.title, 'data-n': spec.id } : { 'data-n': spec.id }}
			style={{ background: colors[p.color], outline: '1px solid #0003' }}
			background={render_relatives(spec.relatives.background)}
			foreground={render_relatives(spec.relatives.foreground)}
			ascended={render_relatives(spec.relatives.ascended)}
			descended={render_relatives(spec.relatives.descended)}
		>
			{spec.children.map((child, i) =>
				child.text !== undefined
					? child.text
					: <Node_or_memo key={child.id} spec={child}/>
			)}
		</Component>
	)
}

const Memo_node = memo(Node)

const Node_or_memo = ({ spec }) => spec.memo ? <Memo_node spec={spec}/> : <Node spec={spec}/>

const App = ({ spec, stack }) =>
	stack
		? <Box width={fill} height={fill}><Stack><Node spec={spec}/></Stack></Box>
		: <Node spec={spec}/>

// Serialization

/*
	Each element is labelled with the step at which it was first in a settled snapshot, so an element that one version recreates where the other keeps it differs.
	Snapshots taken while waiting for the document to settle do not assign labels, because how many of those there are depends on timing.
*/
let born = new WeakMap()
let step = 0
let labelling = false
const id_of = node => {
	if (!born.has(node)) {
		if (!labelling) {
			return 'new'
		}
		born.set(node, step)
	}
	return born.get(node)
}

const round = x => Math.round(x * 100) / 100

/*
	With `classes: 'computed'`, the names of the library's classes are left out (only the test's own, `c0`, `c1`, ..., are kept),
	and the computed values of the properties that the library's classes set are recorded instead.
*/
let classes_mode = 'names'
const test_class = /^c\d+$/
const class_properties = [
	'align-content', 'align-items', 'align-self', 'background-color', 'border-radius', 'box-sizing', 'display', 'flex-basis', 'flex-direction', 'flex-grow', 'flex-shrink', 'flex-wrap',
	'grid-template-columns', 'grid-template-rows', 'height', 'justify-content', 'position', 'scrollbar-width', 'touch-action', 'user-select'
]

const serialize_element = (element, depth, out) => {
	const indent = ' '.repeat(depth)
	const style = []
	for (let i = 0; i < element.style.length; ++i) {
		const name = element.style[i]
		style.push(name + ':' + element.style.getPropertyValue(name) + (element.style.getPropertyPriority(name) ? '!' : ''))
	}
	style.sort()
	const attributes = [ ...element.attributes ]
		.filter(a => a.name !== 'style')
		.map(a =>
			a.name === 'class' && classes_mode === 'computed'
				? 'class=' + a.value.split(' ').filter(name => test_class.test(name)).join(' ')
				: a.name + '=' + a.value
		)
		.sort()
	if (classes_mode === 'computed') {
		const computed = getComputedStyle(element)
		attributes.push('computed=' + class_properties.map(name => computed.getPropertyValue(name)).join('|'))
	}
	const r = element.getBoundingClientRect()
	out.push(
		`${indent}<${element.tagName.toLowerCase()} #${id_of(element)} ${attributes.join(' ')} {${style.join('; ')}} `
		+ `[${round(r.left)},${round(r.top)} ${round(r.width)}x${round(r.height)} s${element.scrollWidth}x${element.scrollHeight}]`
	)
	for (const child of element.childNodes) {
		if (child.nodeType === Node_type.element) {
			serialize_element(child, depth + 1, out)
		} else if (child.nodeType === Node_type.text) {
			out.push(`${indent} "${child.textContent}"`)
		}
	}
}

const Node_type = { element: 1, text: 3 }

const snapshot = () => {
	const out = []
	for (const child of document.body.children) {
		if (child.tagName !== 'SCRIPT') {
			serialize_element(child, 0, out)
		}
	}
	return out.join('\n')
}

const frame = () => new Promise(resolve => requestAnimationFrame(() => resolve()))

// `ascended` and `descended` relatives follow their origin from frame to frame, so this waits until nothing changes for a few frames.
const settled_snapshot = async () => {
	let previous
	let same = 0
	for (let i = 0; i < 60 && same < 3; ++i) {
		await frame()
		const current = snapshot()
		same = current === previous ? same + 1 : 0
		previous = current
	}
	labelling = true
	const final = snapshot()
	labelling = false
	return final
}

window.__equivalence = {
	// Returns a snapshot after mounting a random tree, and after each of `steps` changes to it.
	// `specs`: returns the spec of each step instead of snapshots, for debugging.
	specs: ({ seed, steps = 4, depth = 3 }) => {
		const random = make_random(seed * 2654435761)
		next_id = 0
		const specs = [ random_node(random, depth) ]
		for (let i = 0; i < steps; ++i) {
			specs.push(i % 3 === 1 ? specs[i] : mutate(random, specs[i], random.pick([ 0.1, 0.3, 0.6 ])))
		}
		return specs
	},
	/*
		`distribute`: as in a browser without `max-height: max-content` (Firefox), where the heights of `expand` children of a column are distributed by script.
		`scrollbars`: as on a platform whose scrollbars take space, where boxes that scroll get scrollbars that do not (headless Chromium's take none).
	*/
	run: async ({ seed, steps = 4, depth = 3, stack = false, distribute = false, scrollbars = false, classes = 'names' }) => {
		classes_mode = classes
		if (distribute) {
			override_max_content_height_support(false)
		}
		if (scrollbars) {
			override_platform_scrollbar_thickness(12)
		}
		try {
			return await run(seed, steps, depth, stack)
		} finally {
			override_max_content_height_support(undefined)
			override_platform_scrollbar_thickness(undefined)
		}
	}
}

const run = async (seed, steps, depth, stack) => {
	const random = make_random(seed * 2654435761)
	next_id = 0
	born = new WeakMap()
	step = 0
	let spec = random_node(random, depth)
	const mounted = mount_to_body ({}) (App)
	const snapshots = []
	try {
		flushSync(() => mounted.render({ spec, stack }))
		snapshots.push(await settled_snapshot())
		for (let i = 0; i < steps; ++i) {
			// Some steps re-render with the same spec, which only constructs equal values again.
			step = i + 1
			spec = i % 3 === 1 ? spec : mutate(random, spec, random.pick([ 0.1, 0.3, 0.6 ]))
			flushSync(() => mounted.render({ spec, stack }))
			snapshots.push(await settled_snapshot())
		}
	} finally {
		flushSync(() => mounted.unmount())
	}
	// Nothing is left behind.
	snapshots.push(snapshot())
	return snapshots
}
