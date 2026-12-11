import React, { useLayoutEffect, useState } from 'react'
import { align, Box, Column, Row, edges, fill, mount_to_body, overflow } from '../src/index.js'
import { override_max_content_height_support, supports_max_content_height } from '../src/layout.js'
import { E, compute_expected_lengths, to_length } from './expand.js'

/*
	A page for trying `height={expand}` on the children of a `Column`.

		npm run debug test/expand.x.jsx

	Edit this file and save, and the page reloads.

	The children of the column are described the same way as in the tests (see `test/expand.js`):
		E (factor, content)                        height={expand ({ factor })}, with content of the given height
		{ type: 'px', length }                     height={length}
		{ type: 'content', content }               height={content}
		{ type: 'grow', factor, content }          height={grow ({ factor })}
		{ type: 'fill', factor }                   height={fill ({ factor })}
*/
const initial_parent_height = 300
const initial_gap = 0
const initial_children = [
	E(1, 20),
	E(1, 500),
	E(3, 500),
	{ type: 'px', length: 30 },
	{ type: 'fill', factor: 1 }
]

const colors = [ '#8ecae6', '#b7e4c7', '#ffb703', '#f4acb7', '#e9d985', '#cdb4db', '#a3b18a' ]
const color = index => colors[index % colors.length]

const stripes = 'repeating-linear-gradient(to bottom, transparent 0 19px, rgba(0, 0, 0, 0.35) 19px 20px)'

const round = x => Math.round(x * 100) / 100

const describe_length = child => ({
	px: () => `${child.length}`,
	content: () => 'content',
	grow: () => `grow ({ factor: ${child.factor} })`,
	fill: () => `fill ({ factor: ${child.factor} })`,
	expand: () => `expand ({ factor: ${child.factor} })`
})[child.type]()

// The content of each child is striped every 20px, and `expand` children scroll, so that it is visible how much of its content a child has height for.
const Child = ({ child, index }) =>
	<Column
		class_name={`child${index}`}
		height={to_length(child)}
		width={fill}
		overflow={child.type === 'expand' ? overflow.scroll_y() : undefined}
		style={{ background: color(index) }}
	>
		{child.content === undefined ? null : <Box height={child.content} width={fill} style={{ background: stripes }}></Box>}
	</Column>

const Number_input = ({ on_change, step = 10, value }) =>
	<input
		type='number'
		min='0'
		step={step}
		value={value}
		onChange={event => on_change(Math.max(0, Number(event.target.value) || 0))}
		style={{ width: 64 }}
	/>

const cell_style = { padding: '2px 10px 2px 0', textAlign: 'left', whiteSpace: 'nowrap' }

const App = () => {
	const [ children, set_children ] = useState(initial_children)
	const [ parent_height, set_parent_height ] = useState(initial_parent_height)
	const [ gap, set_gap ] = useState(initial_gap)
	const [ script_is_forced, set_script_is_forced ] = useState(false)
	const [ heights, set_heights ] = useState([])

	const browser_supports_css = supports_max_content_height()
	const expected = compute_expected_lengths(children, parent_height, gap)

	const update_child = (index, properties) =>
		set_children(children.map((child, i) => i === index ? { ...child, ...properties } : child))

	const force_script = value => {
		// Layout is done by script when the browser is treated as not having `max-height: max-content` for the children of a column, as in Firefox.
		override_max_content_height_support(value ? false : undefined)
		set_script_is_forced(value)
	}

	// Display the height of each child as it is when painted.
	useLayoutEffect(() => {
		const nodes = children.map((_, index) => document.querySelector(`.child${index}`))
		const measure = () => set_heights(nodes.map(node => node.getBoundingClientRect().height))
		let frame
		const observer = new ResizeObserver(() => {
			cancelAnimationFrame(frame)
			frame = requestAnimationFrame(measure)
		})
		nodes.forEach(node => observer.observe(node))
		return () => {
			cancelAnimationFrame(frame)
			observer.disconnect()
		}
	}, [ children, gap, parent_height, script_is_forced ])

	return (
		<Row padding={edges(20)} layout_x={align.start({ gap: 30 })} style={{ fontFamily: 'sans-serif', fontSize: '14px' }}>
			<Column
				key={script_is_forced ? 'script' : 'css'}
				class_name='parent'
				height={parent_height}
				width={160}
				layout_y={align.start({ gap })}
				style={{ background: '#dddddd', outline: '1px solid #888888' }}
			>
				{children.map((child, index) => <Child key={index} child={child} index={index}/>)}
			</Column>

			<Column layout_y={align.start({ gap: 16 })}>
				<Row layout_x={align.start({ gap: 8 })} layout_y={align.center}>
					<span>Column height</span>
					<input
						type='range'
						min='0'
						max='900'
						value={parent_height}
						onChange={event => set_parent_height(Number(event.target.value))}
						style={{ width: 300 }}
					/>
					<Number_input value={parent_height} on_change={set_parent_height}/>
					<span>gap</span>
					<Number_input value={gap} on_change={set_gap} step={5}/>
				</Row>

				<Box>
					<table style={{ borderCollapse: 'collapse' }}>
						<thead>
							<tr>
								{[ '', 'height=', 'factor', 'content / px', 'actual', 'by definition', '' ].map((heading, index) =>
									<th key={index} style={cell_style}>{heading}</th>
								)}
							</tr>
						</thead>
						<tbody>
							{children.map((child, index) => {
								const is_as_expected = heights[index] !== undefined && Math.abs(heights[index] - expected[index]) <= 0.1
								return (
									<tr key={index}>
										<td style={cell_style}>
											<div style={{ background: color(index), height: 14, width: 14 }}></div>
										</td>
										<td style={{ ...cell_style, fontFamily: 'monospace' }}>{describe_length(child)}</td>
										<td style={cell_style}>
											{child.factor === undefined
												? null
												: <Number_input value={child.factor} step={0.5} on_change={factor => update_child(index, { factor })}/>
											}
										</td>
										<td style={cell_style}>
											{child.type === 'px'
												? <Number_input value={child.length} on_change={length => update_child(index, { length })}/>
												: child.content === undefined
													? null
													: <Number_input value={child.content} on_change={content => update_child(index, { content })}/>
											}
										</td>
										<td className={`actual${index}`} style={{ ...cell_style, color: is_as_expected ? 'inherit' : '#cc0000', fontWeight: 'bold' }}>
											{heights[index] === undefined ? '' : round(heights[index])}
										</td>
										<td className={`expected${index}`} style={cell_style}>{round(expected[index])}</td>
										<td style={cell_style}>
											<button onClick={() => set_children(children.filter((_, i) => i !== index))}>remove</button>
										</td>
									</tr>
								)
							})}
						</tbody>
					</table>
				</Box>

				<Row layout_x={align.start({ gap: 8 })}>
					<button onClick={() => set_children([ ...children, E(1, 200) ])}>add expand</button>
					<button onClick={() => set_children([ ...children, { type: 'fill', factor: 1 } ])}>add fill</button>
					<button onClick={() => set_children([ ...children, { type: 'grow', factor: 1, content: 40 } ])}>add grow</button>
					<button onClick={() => set_children([ ...children, { type: 'content', content: 40 } ])}>add content</button>
					<button onClick={() => set_children([ ...children, { type: 'px', length: 40 } ])}>add px</button>
				</Row>

				<Box>
					{browser_supports_css || script_is_forced
						?
							<label>
								<input type='checkbox' checked={script_is_forced} onChange={event => force_script(event.target.checked)}/>
								{' '}Lay out by script, as in Firefox (this browser can do it with CSS alone)
							</label>
						:
							<span>This browser lays out multiple expand children by script.</span>
					}
				</Box>

				<Box width={520}>
					<span style={{ color: '#555555' }}>
						Stripes are 20px apart. A child whose content is taller than its height scrolls.
						"by definition" is computed from the meaning of the lengths (<code>compute_expected_lengths</code> in <code>test/expand.js</code>), not from the page;
						"actual" turns red when the page differs from it.
					</span>
				</Box>
			</Column>
		</Row>
	)
}

export default async () => {
	// This page is changed by hand rather than by a test, so its updates are not made within `act`.
	globalThis.IS_REACT_ACT_ENVIRONMENT = false
	const { unmount, render } = mount_to_body ({}) (App)
	render({})
	return unmount
}
