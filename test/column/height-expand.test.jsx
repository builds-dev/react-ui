import * as assert from 'uvu/assert'
import React from 'react'
import { align, Box, Column, content, grow, mount_to_body, overflow } from '../../src/index.js'
import { override_max_content_height_support, supports_max_content_height } from '../../src/layout.js'
import { act } from '../../test/util.js'
import { E, assert_lengths, compute_expected_lengths, painted, to_length } from '../../test/expand.js'

const colors = [ 'lightblue', 'lightgreen', 'orange', 'pink', 'khaki' ]

const Child = ({ child, name }) =>
	<Column
		class_name={name}
		height={to_length(child)}
		overflow={child.scroll ? overflow.scroll_y() : undefined}
		style={{ background: colors[name.length % colors.length] }}
	>
		{child.children
			? child.children.map((child, index) => <Child key={child.key ?? index} child={child} name={`${name}_${index}`}/>)
			: child.content === undefined ? null : <Box height={child.content} width={40}></Box>
		}
	</Column>

const App = ({ children = [], gap = 0, parent_height = 300 }) =>
	<Box height={4000}>
		<Column class_name='parent' height={parent_height} width={100} layout_y={align.start ({ gap })} style={{ background: '#cccccc' }}>
			{children.map((child, index) => <Child key={child.key ?? index} child={child} name={`child${index}`}/>)}
		</Column>
	</Box>

const box = name => document.querySelector('.' + name)
const height = node => node.getBoundingClientRect().height
const heights = children => children.map((_, index) => height(box(`child${index}`)))

const px = length => ({ type: 'px', length })
const fill_child = factor => ({ type: 'fill', factor })
const grow_child = (factor, content) => ({ type: 'grow', factor, content })
const content_child = content => ({ type: 'content', content })

const static_cases = {
	'An only child is the height of its content when there is enough height.': [ [ E(1, 100) ], 300 ],
	'An only child is the height of its parent when its content is taller.': [ [ E(1, 400) ], 300 ],
	'A child has the height remaining after a px height sibling when its content is taller.': [ [ E(1, 400), px(50) ], 300 ],
	'A child has the height remaining after a content height sibling when its content is taller.': [ [ content_child(50), E(1, 400) ], 300 ],
	'A child has the height remaining after the content of a grow height sibling when its content is taller.': [ [ E(1, 400), grow_child(1, 50) ], 300 ],
	'A child is the height of its content and a grow height sibling has the remaining height when there is enough height.': [ [ E(1, 100), grow_child(1, 50) ], 300 ],
	'A child is the height of its content and a fill height sibling has the remaining height when there is enough height.': [ [ E(1, 100), fill_child(1) ], 300 ],
	'A child leaves no height for a fill height sibling when its content is taller than its parent.': [ [ E(1, 400), fill_child(1) ], 300 ],
	'Siblings are each the height of their content when there is enough height.': [ [ E(1, 150), E(1, 30), E(1, 100) ], 300 ],
	'Siblings with content taller than their portion have equal height.': [ [ E(1, 400), E(1, 1000) ], 300 ],
	'A sibling with content shorter than its portion is the height of its content, and the other has the remaining height.': [ [ E(1, 400), E(1, 20) ], 300 ],
	'Siblings with content shorter than their portion are the height of their content, and the others share the remaining height.': [ [ E(1, 400), E(1, 20), E(1, 1000), E(1, 50), E(1, 130) ], 400 ],
	'Siblings share the height remaining after px height siblings.': [ [ E(1, 400), px(60), E(1, 40), px(10), E(1, 500) ], 300 ],
	'Siblings have their heights before fill height siblings, which have no height when there is not enough.': [ [ E(1, 300), fill_child(1), E(1, 300) ], 300 ],
	'Siblings have their heights before fill and grow height siblings, which share the remaining height.': [ [ E(1, 100), grow_child(1, 40), E(1, 20), fill_child(3) ], 300 ],
	'Siblings share the height remaining after the content of a grow height sibling.': [ [ E(1, 300), grow_child(1, 40), E(1, 20), E(1, 500) ], 300 ],
	'Siblings have no height when their siblings leave none.': [ [ E(1, 100), px(400), E(1, 50) ], 300 ],
	'Siblings share height in proportion to factor.': [ [ E(1, 1000), E(2, 1000) ], 300 ],
	'Siblings share the height remaining after a px height sibling in proportion to factor.': [ [ px(60), E(1, 1000), E(2, 1000) ], 300 ],
	'Three siblings share height in proportion to factor.': [ [ E(1, 1000), E(3, 1000), E(3, 1000) ], 280 ],
	'A sibling with content shorter than its portion is the height of its content, and the others share the remaining height in proportion to factor.': [ [ E(1, 1000), E(1, 30), E(2, 1000) ], 300 ],
	'Siblings of several factors and content heights, with other siblings.': [ [ E(2, 500), content_child(50), E(5, 80), E(0.5, 300), fill_child(1), E(3, 90) ], 400 ],
	'Factors less than 1 share height in proportion to factor.': [ [ E(0.5, 1000), E(1, 1000) ], 300 ],
	'Factors that are all less than 1 share height in proportion to factor.': [ [ E(0.1, 1000), E(0.3, 1000), px(20) ], 300 ],
	'An only child with a factor less than 1 is the height of its content when there is enough height.': [ [ E(0.25, 200) ], 300 ],
	'An only child with a factor less than 1 is the height of its parent when its content is taller.': [ [ E(0.25, 2000) ], 300 ],
	'Children with factors less than 1 are the height of their content when there is enough height, and leave the remaining height to a fill height sibling.': [ [ E(0.25, 200), E(0.1, 60), fill_child(1) ], 300 ],
	'Children with factors less than 1 with content shorter than their portion are the height of their content.': [ [ E(0.5, 200), E(0.2, 20), E(0.1, 800) ], 300 ],
	'A child with a factor of 0 has no height.': [ [ E(0, 100), E(1, 400), E(0, 20) ], 300 ],
	'Siblings share the height remaining after gaps.': [ [ E(1, 300), E(1, 20), px(30), E(2, 700) ], 300, 10 ]
}

const run = async supported => {
	override_max_content_height_support(supported)
	const path = `With${supported ? '' : 'out'} max-height: max-content: `
	const { unmount, render } = await act(() => mount_to_body ({}) (App))

	const check = async (description, props, expected = compute_expected_lengths(props.children, props.parent_height, props.gap)) => {
		await act(() => render(props))
		await painted()
		assert_lengths(heights(props.children), expected, path + description)
		// the wrapper of each `expand` child is the same size as the child
		props.children.forEach((child, index) => {
			if (child.type === 'expand') {
				const node = box(`child${index}`)
				assert_lengths(
					[ height(node.parentNode), node.parentNode.getBoundingClientRect().width ],
					[ height(node), node.getBoundingClientRect().width ],
					path + description + ` The wrapper of child ${index} is the same size as it.`
				)
			}
		})
	}

	for (const [ description, [ children, parent_height, gap = 0 ] ] of Object.entries(static_cases)) {
		await check(description, { children, gap, parent_height })
		// and when mounted that way, rather than updated to it
		await act(() => render({ children: [] }))
	}

	await check(
		'The example in the README.',
		{ children: [ E(1, 20), E(1, 500), E(3, 500) ], parent_height: 300 },
		[ 20, 70, 210 ]
	)

	// the parent's height is not definite
	for (const parent_height of [ content, grow ]) {
		const children = [ E(1, 400), E(2, 20), E(0.25, 700), px(30) ]
		await check(
			`Children of a ${parent_height === grow ? 'grow' : 'content'} height column are the height of their content.`,
			{ children, parent_height },
			[ 400, 20, 700, 30 ]
		)
	}
	await check(
		'A child with a factor of 0 has no height in a content height column.',
		{ children: [ E(0, 100), E(1, 60) ], parent_height: content },
		[ 0, 60 ]
	)
	await act(() => render({ children: [] }))

	// changes
	{
		const children = [
			{ ...E(1, 100), key: 'a' },
			{ ...px(50), key: 'b' },
			{ ...E(1, 20), key: 'c' },
			{ ...E(2, 60), key: 'd' },
			{ ...fill_child(1), key: 'e' }
		]
		let props = { children, parent_height: 400 }
		const change = async (description, update) => {
			props = update(props)
			await check('After changes: ' + description, props)
		}
		const set = (key, changes) => props => ({
			...props,
			children: props.children.map(child => child.key === key ? { ...child, ...changes } : child)
		})
		await change('initially, there is enough height.', x => x)
		await change('the content of a child became taller than its portion.', set('a', { content: 500 }))
		await change('the content of another child became taller than its portion.', set('d', { content: 900 }))
		await change('the content of a child became taller, within its portion.', set('c', { content: 90 }))
		await change('the content of a child became shorter than its portion.', set('a', { content: 30 }))
		await change('the content of the only child taller than its portion became shorter than it.', set('d', { content: 40 }))
		await change('the content of all became taller than their portions.', x => [ 'a', 'c', 'd' ].reduce((x, key) => set(key, { content: 800 }) (x), x))
		await change('the parent became shorter.', x => ({ ...x, parent_height: 200 }))
		await change('the parent became shorter than a px height sibling.', x => ({ ...x, parent_height: 40 }))
		await change('the parent became much taller.', x => ({ ...x, parent_height: 3000 }))
		await change('the parent became shorter again.', x => ({ ...x, parent_height: 400 }))
		await change('a px height sibling became taller.', set('b', { length: 200 }))
		await change('a px height sibling became shorter.', set('b', { length: 10 }))
		await change('the content of one child became shorter and of another became taller.', x => set('c', { content: 900 }) (set('a', { content: 60 }) (x)))
		await change('the content of all doubled.', x => [ [ 'a', 120 ], [ 'c', 1800 ], [ 'd', 1600 ] ].reduce((x, [ key, content ]) => set(key, { content }) (x), x))
		await change('the content of a child taller than its portion became taller.', set('c', { content: 5000 }))
		await change('the content of a child taller than its portion became shorter, but still taller than its portion.', set('c', { content: 600 }))
		await change('the content of a child taller than its portion became shorter than its portion.', set('c', { content: 100 }))
		await change('the factor of a child changed.', set('d', { factor: 0.5 }))
		await change('the factor of a child changed to 0.', set('d', { factor: 0 }))
		await change('the factor of a child changed from 0.', set('d', { factor: 3 }))
		await change('a child was removed.', x => ({ ...x, children: x.children.filter(child => child.key !== 'c') }))
		await change('a child was added.', x => ({ ...x, children: [ ...x.children, { ...E(1, 700), key: 'f' } ] }))
		await change('a child was added before the others.', x => ({ ...x, children: [ { ...E(4, 700), key: 'g' }, ...x.children ] }))
		await change('the height of a child changed from expand.', set('a', { type: 'px', length: 70 }))
		await change('the height of a child changed to expand.', set('b', { type: 'expand', factor: 1, content: 300 }))
		await change('all but one child with expand height was removed.', x => ({ ...x, children: x.children.filter(child => child.type !== 'expand' || child.key === 'f') }))
		await change('a child with expand height was added to the only one.', x => ({ ...x, children: [ ...x.children, { ...E(1, 900), key: 'h' } ] }))
	}
	await act(() => render({ children: [] }))

	// scroll positions
	{
		const children = [
			{ ...E(1, 1000, { scroll: true }), key: 'a' },
			{ ...E(1, 600, { scroll: true }), key: 'b' },
			{ ...px(40), key: 'c' }
		]
		let props = { children, parent_height: 300 }
		await check('Scrollable children have their portions.', props)
		box('child0').scrollTop = 400
		box('child1').scrollTop = 200
		await painted()
		const set = (index, changes) => {
			props = { ...props, children: props.children.map((child, i) => i === index ? { ...child, ...changes } : child) }
			return props
		}
		await check('After the content of a scrolled child becomes taller, children have their portions.', set(1, { content: 800 }))
		await check('After a px height sibling of scrolled children becomes taller, children have their portions.', set(2, { length: 80 }))
		props = { ...props, parent_height: 260 }
		await check('After the parent of scrolled children becomes shorter, children have their portions.', props)
		await check('After the content of another scrolled child becomes taller, children have their portions.', set(0, { content: 1200 }))
		assert.equal(
			[ box('child0').scrollTop, box('child1').scrollTop ],
			[ 400, 200 ],
			path + 'Children are still scrolled to the same positions after the lengths around them have changed.'
		)
		await check('After the content of a scrolled child becomes shorter than its portion, children have their portions.', set(0, { content: 50 }))
		assert.equal(
			box('child1').scrollTop,
			200,
			path + 'A child is still scrolled to the same position after its sibling no longer needs its portion.'
		)
	}
	await act(() => render({ children: [] }))

	// a child with expand height that has children with expand height
	{
		const nested = inner => ({ ...E(1, undefined), children: inner, content: inner.reduce((sum, child) => sum + (child.content ?? child.length), 0) })
		const inner_heights = (index, inner) => inner.map((_, i) => height(box(`child${index}_${i}`)))
		const check_nested = async (description, props) => {
			await check(description, props)
			const outer = compute_expected_lengths(props.children, props.parent_height)
			props.children.forEach((child, index) => {
				if (child.children) {
					assert_lengths(
						inner_heights(index, child.children),
						compute_expected_lengths(child.children, outer[index]),
						path + description + ' Its children share its height.'
					)
				}
			})
		}
		const inner = [ { ...E(1, 300), key: 'a' }, { ...E(1, 30), key: 'b' }, { ...px(20), key: 'c' } ]
		let props = { children: [ { ...nested(inner), key: 'a' }, { ...E(1, 500), key: 'b' } ], parent_height: 400 }
		await check_nested('A child with children shares height with its sibling.', props)
		props = { ...props, children: [ props.children[0], { ...props.children[1], content: 100 } ] }
		await check_nested('A child with children has the height its sibling no longer needs.', props)
		props = { ...props, parent_height: 250 }
		await check_nested('A child with children has less height when its parent becomes shorter.', props)
		props = { ...props, children: [ { ...nested([ { ...inner[0], content: 40 }, inner[1], inner[2], { ...E(2, 15), key: 'd' } ]), key: 'a' }, props.children[1] ] }
		await check_nested('A child with children is the height of its content when that becomes shorter than its portion.', props)
		props = { ...props, children: [ { ...nested([ { ...inner[0], content: 900 }, { ...inner[1], content: 700 }, inner[2] ]), key: 'a' }, { ...E(1, 2000), key: 'b' } ] }
		await check_nested('A child with children has its portion when its content becomes taller than that.', props)
	}

	await act(unmount)
}

export default async () => {
	try {
		const supported = supports_max_content_height()
		await run(supported)
		if (supported) {
			// The way height is distributed where `max-height: max-content` is not implemented does not depend on that, so it can be tested here too.
			await run(false)
		}
	} finally {
		override_max_content_height_support(undefined)
	}
	return () => {}
}
