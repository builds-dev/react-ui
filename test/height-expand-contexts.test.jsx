import * as assert from 'uvu/assert'
import React from 'react'
import { align, Box, Column, Row, expand, fill, grow, mount_to_body, ratio } from '../src/index.js'
import { override_max_content_height_support, supports_max_content_height } from '../src/layout.js'
import { act } from './util.js'
import { E, assert_lengths, compute_expected_lengths, painted, to_length } from './expand.js'

/*
	A box with `height={expand}` is the height of its content, but no taller than its parent allows, wherever it is,
	and its height is definite to its children, so that they can share it.
*/

const Children = ({ children }) =>
	children.map((child, index) =>
		<Column key={index} class_name={`child${index}`} height={to_length(child)} style={{ background: [ 'lightblue', 'lightgreen', 'orange' ][index % 3] }}>
			<Box height={child.content} width={40}></Box>
		</Column>
	)

// Each of these puts a column with `height={expand}` somewhere that allows it a height of 200.
const contexts = {
	'as a child of a row': children =>
		<Row class_name='context' height={200} width={300}>
			<Box width={20} height={fill}></Box>
			<Column class_name='subject' height={expand} style={{ background: '#cccccc' }}>
				<Children>{children}</Children>
			</Column>
		</Row>,
	'as a child of a row that is a child of a column': children =>
		<Column height={500}>
			<Box height={300} width={20}></Box>
			<Row class_name='context' height={fill} width={300}>
				<Column class_name='subject' height={expand} style={{ background: '#cccccc' }}>
					<Children>{children}</Children>
				</Column>
			</Row>
		</Column>,
	'as a child of a column': children =>
		<Column class_name='context' height={200} width={300}>
			<Column class_name='subject' height={expand} style={{ background: '#cccccc' }}>
				<Children>{children}</Children>
			</Column>
		</Column>,
	'as a child of a box in a row': children =>
		<Row height={200} width={300}>
			<Box class_name='context' height={fill}>
				<Column class_name='subject' height={expand} style={{ background: '#cccccc' }}>
					<Children>{children}</Children>
				</Column>
			</Box>
		</Row>,
	'in the foreground of a box': children =>
		<Box
			class_name='context'
			height={200}
			width={300}
			foreground={[
				<Column class_name='subject' height={expand} anchor_x={[ 0.5, 0.5 ]} anchor_y={[ 1, 1 ]} style={{ background: '#cccccc' }}>
					<Children>{children}</Children>
				</Column>
			]}
		>
		</Box>,
	'in the background of a row': children =>
		<Row
			class_name='context'
			height={200}
			width={300}
			background={[
				<Column class_name='subject' height={expand} width={ratio(0.5)} anchor_x={[ 1, 1 ]} style={{ background: '#cccccc' }}>
					<Children>{children}</Children>
				</Column>
			]}
		>
		</Row>
}

const cases = {
	'with children that fit': [ E(1, 100), E(1, 20), { type: 'px', length: 30, content: 10 } ],
	'with one child taller than the height it allows': [ { type: 'px', length: 30, content: 10 }, E(1, 500) ],
	'with children taller than the height it allows': [ E(1, 300), E(1, 20), E(2, 600) ],
	'with children taller than the height it allows and a fill height child': [ E(1, 300), { type: 'fill', factor: 1, content: 5 }, E(3, 600) ],
	'with a child that leaves it no height': [ E(1, 300), { type: 'px', length: 250, content: 10 }, E(3, 600) ]
}

const height = node => node.getBoundingClientRect().height
const subject = () => document.querySelector('.subject')

const run = async supported => {
	override_max_content_height_support(supported)
	const path = `With${supported ? '' : 'out'} max-height: max-content, a column with height={expand} `
	const { unmount, render } = await act(() => mount_to_body ({}) (({ content }) => content || null))

	for (const [ context_name, context ] of Object.entries(contexts)) {
		for (const [ case_name, children ] of Object.entries(cases)) {
			const description = `${path}${context_name}, ${case_name}`
			await act(() => render({ content: context(children) }))
			await painted()
			const content_height = children.reduce((sum, child) => sum + (child.type === 'px' ? child.length : child.type === 'fill' ? 0 : child.content), 0)
			const expected_height = Math.min(content_height, 200)
			assert_lengths([ height(subject()) ], [ expected_height ], description + ', is the height of its content, but no taller than its parent allows.')
			assert_lengths(
				children.map((_, index) => height(document.querySelector(`.child${index}`))),
				compute_expected_lengths(children, expected_height),
				description + ', has children that share its height.'
			)
			const wrapper = subject().parentNode.getBoundingClientRect()
			const box = subject().getBoundingClientRect()
			assert_lengths(
				[ wrapper.height, wrapper.width, wrapper.left, wrapper.top ],
				[ box.height, box.width, box.left, box.top ],
				description + ', is the same size as its wrapper and in the same place.'
			)
		}
		await act(() => render({}))
	}

	// position of relatives
	{
		await act(() => render({ content: contexts['in the foreground of a box'] (cases['with children that fit']) }))
		await painted()
		const origin = document.querySelector('.context').getBoundingClientRect()
		const box = subject().getBoundingClientRect()
		assert_lengths(
			[ box.bottom, (box.left + box.right) / 2 ],
			[ origin.bottom, (origin.left + origin.right) / 2 ],
			path + 'in the foreground of a box is positioned by its anchors.'
		)
		await act(() => render({ content: contexts['in the background of a row'] (cases['with children that fit']) }))
		await painted()
		const origin2 = document.querySelector('.context').getBoundingClientRect()
		const box2 = subject().getBoundingClientRect()
		assert_lengths(
			[ box2.right, box2.top, box2.width ],
			[ origin2.right, origin2.top, 150 ],
			path + 'in the background of a row is positioned by its anchors and has its width.'
		)
	}

	// as the root, its parent is the viewport, so it is the height of its content, but no taller than the viewport
	{
		const viewport_height = document.documentElement.clientHeight
		for (const [ case_name, children ] of Object.entries({
			'with children shorter than the viewport': [ E(1, 10), E(1, 20) ],
			'with children taller than the viewport': [ E(1, viewport_height), E(1, 20), E(2, viewport_height * 3) ]
		})) {
			await act(() => render({
				content:
					<Column class_name='subject' height={expand} style={{ background: '#cccccc' }}>
						<Children>{children}</Children>
					</Column>
			}))
			await painted()
			const expected_height = Math.min(children.reduce((sum, child) => sum + child.content, 0), viewport_height)
			assert_lengths(
				[ height(subject()) ],
				[ expected_height ],
				`${path}as the root, ${case_name}, is the height of its content, but no taller than the viewport.`
			)
			assert_lengths(
				children.map((_, index) => height(document.querySelector(`.child${index}`))),
				compute_expected_lengths(children, expected_height),
				`${path}as the root, ${case_name}, has children that share its height.`
			)
		}
	}

	// the height of a row with `height={expand}` is definite to its children too
	{
		await act(() => render({
			content:
				<Row height={200} width={300}>
					<Row class_name='subject' height={expand}>
						<Box height={50} width={20}></Box>
						<Box class_name='filler' height={fill} width={20}></Box>
						<Box class_name='half' height={ratio(0.5)} width={20}></Box>
					</Row>
				</Row>
		}))
		await painted()
		assert_lengths(
			[ height(subject()), height(document.querySelector('.filler')), height(document.querySelector('.half')) ],
			[ 50, 50, 25 ],
			'A row with height={expand} as a child of a row is the height of its content, and its children with fill and ratio heights have that height and a ratio of it.'
		)
	}

	// apart from its height, a box with `height={expand}` is the same as one with content height
	{
		const text = 'aaaa aaaa aaaa aaaa aaaa aaaa'
		const widths = { 'content': undefined, 'px': 50, 'fill': fill, 'fill with a maximum': fill ({ maximum: 40 }), 'grow': grow, 'expand': expand, 'ratio': ratio(0.5) }
		const contents = { 'text that wraps': text, 'text that does not wrap': 'aa', 'a box wider than its parent': <Box height={20} width={150}></Box>, 'nothing': null }
		const parents = {
			'a column': (key, child) => <Column key={key} width={100}>{child}</Column>,
			'a column that centers': (key, child) => <Column key={key} width={100} layout_x={align.center}>{child}</Column>,
			'a content width column': (key, child) => <Column key={key}>{child}</Column>,
			'a row': (key, child) => <Row key={key} width={100}>{child}</Row>,
			'a row with a sibling': (key, child) => <Row key={key} width={100}>{child}<Box height={5} width={30}></Box></Row>,
			'a content width row': (key, child) => <Row key={key}>{child}</Row>
		}
		const rect = node => {
			const { height, left, top, width } = node.getBoundingClientRect()
			const parent = node.closest('.case').getBoundingClientRect()
			return [ height, width, left - parent.left, top - parent.top ]
		}
		for (const [ parent_name, parent ] of Object.entries(parents)) {
			for (const [ width_name, width ] of Object.entries(widths)) {
				for (const [ content_name, content ] of Object.entries(contents)) {
					await act(() => render({
						content:
							<Column width={300} style={{ font: '10px/20px monospace' }}>
								{[ undefined, expand ].map((height, index) =>
									<Box key={index} class_name='case'>
										{parent(index, <Box class_name={`compared${index}`} height={height} width={width} style={{ background: 'lightblue' }}>{content}</Box>)}
									</Box>
								)}
							</Column>
					}))
					await painted()
					assert_lengths(
						rect(document.querySelector('.compared1')),
						rect(document.querySelector('.compared0')),
						`${path}as a child of ${parent_name}, with width ${width_name}, containing ${content_name}, has the same size and position as it would with content height.`
					)
					const parent_rects = [ ...document.querySelectorAll('.case') ].map(node => node.firstElementChild.getBoundingClientRect())
					assert_lengths(
						[ parent_rects[1].height, parent_rects[1].width ],
						[ parent_rects[0].height, parent_rects[0].width ],
						`${path}as a child of ${parent_name}, with width ${width_name}, containing ${content_name}, leaves its parent the same size as it would with content height.`
					)
				}
			}
		}
	}

	// a factor of 0 is no height
	{
		await act(() => render({
			content:
				<Row height={200} width={300}>
					<Column class_name='subject' height={expand ({ factor: 0 })}>
						<Box height={50} width={20}></Box>
					</Column>
				</Row>
		}))
		await painted()
		assert_lengths([ height(subject()) ], [ 0 ], 'A child of a row with height={expand ({ factor: 0 })} has no height.')
	}

	await act(unmount)
}

export default async () => {
	try {
		const supported = supports_max_content_height()
		await run(supported)
		if (supported) {
			await run(false)
		}
	} finally {
		override_max_content_height_support(undefined)
	}
	return () => {}
}
