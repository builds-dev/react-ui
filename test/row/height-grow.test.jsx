import * as assert from 'uvu/assert'
import React from 'react'
import { align, Box, Column, Row, expand, fill, grow, ratio, mount_to_body } from '../../src/index.js'
import { act } from '../../test/util.js'

/*
	A child of a row with `height={grow}` is the height of its content, but no less than the height of the row, wherever it is,
	and its height is definite to its children, so that a `fill` child has the height that remains.
*/
const height = selector => Math.round(document.querySelector(selector).getBoundingClientRect().height)

export default async () => {
	const { unmount, render } = await act(() => mount_to_body ({}) (({ content }) => content || null))
	const show = content => act(() => render({ content }))

	await show(
		<Row height={200} width={300}>
			<Column class_name='tall' height={grow}><Box height={500} width={20}/></Column>
			<Column class_name='short' height={grow}><Box height={50} width={20}/></Column>
			<Column class_name='none' height={grow ({ factor: 0 })}><Box height={50} width={20}/></Column>
		</Row>
	)
	assert.equal(height('.tall'), 500, 'A child with grow height whose content is taller than the row is the height of its content.')
	assert.equal(height('.short'), 200, 'A child with grow height whose content is shorter than the row is the height of the row.')
	assert.equal(height('.none'), 50, 'A child with grow height and a factor of 0 is the height of its content.')

	await show(
		<Row width={300}>
			<Box height={300} width={20}/>
			<Column class_name='subject' height={grow}><Box height={50} width={20}/></Column>
		</Row>
	)
	assert.equal(height('.subject'), 300, 'In a row whose height comes from its content, a child with grow height is the height of the row.')

	await show(
		<Column height={600} width={300}>
			<Box height={100}/>
			<Row height={fill}>
				<Column class_name='tall' height={grow}>
					<Box height={900} width={20}/>
					<Box class_name='tall_fill' height={fill} width={20}/>
				</Column>
				<Column class_name='short' height={grow}>
					<Box height={100} width={20}/>
					<Box class_name='short_fill' height={fill} width={20}/>
				</Column>
				<Row class_name='row' height={grow}>
					<Box height={100} width={20}/>
					<Box class_name='row_fill' height={fill} width={20}/>
				</Row>
			</Row>
		</Column>
	)
	assert.equal([ height('.tall'), height('.tall_fill') ], [ 900, 0 ], 'In a row with fill height, a child with grow height and taller content is the height of its content, and leaves none to its fill child.')
	assert.equal([ height('.short'), height('.short_fill') ], [ 500, 400 ], 'A column with grow height whose content is shorter than the row is the height of the row, and its fill child has what remains.')
	assert.equal([ height('.row'), height('.row_fill') ], [ 500, 500 ], 'A row with grow height whose content is shorter than the row is the height of the row, and its fill child has that height.')

	await show(
		<Box width={100}>
			<Row class_name='parent' height={grow} width={fill}>
				<Box height={25} width={10}/>
				<Column class_name='tall' height={grow}><Box height={30} width={10}/></Column>
				<Column class_name='short' height={grow}><Box height={10} width={10}/></Column>
			</Row>
		</Box>
	)
	assert.equal([ height('.parent'), height('.tall'), height('.short') ], [ 30, 30, 30 ], 'In a row with grow height, children with grow height are the height of the tallest content.')

	await show(
		<Row height={200} width={300}>
			<Column class_name='subject' height={grow} overflow={{ x: 'scroll', y: 'scroll' }}><Box height={500} width={20}/></Column>
		</Row>
	)
	assert.equal(height('.subject'), 500, 'A child with grow height that scrolls is the height of its content, as it would be if it did not.')

	// apart from its height, a box with `height={grow}` is the same as one with content height
	{
		const text = 'aaaa aaaa aaaa aaaa aaaa aaaa'
		const widths = { 'content': undefined, 'px': 50, 'fill': fill, 'fill with a maximum': fill ({ maximum: 40 }), 'grow': grow, 'expand': expand, 'ratio': ratio(0.5) }
		const contents = { 'text that wraps': text, 'text that does not wrap': 'aa', 'a box wider than its parent': <Box height={20} width={150}></Box>, 'nothing': null }
		const parents = {
			'a row': (key, child) => <Row key={key} width={100} height={40}>{child}</Row>,
			'a row that centers': (key, child) => <Row key={key} width={100} height={40} layout_x={align.center}>{child}</Row>,
			'a row with a sibling': (key, child) => <Row key={key} width={100} height={40}>{child}<Box height={5} width={30}></Box></Row>,
			'a content width row': (key, child) => <Row key={key} height={40}>{child}</Row>
		}
		const rect = node => {
			const { width, left, top } = node.getBoundingClientRect()
			const parent = node.closest('.case').getBoundingClientRect()
			return [ width, left - parent.left, top - parent.top ]
		}
		for (const [ parent_name, parent ] of Object.entries(parents)) {
			for (const [ width_name, width ] of Object.entries(widths)) {
				for (const [ content_name, content ] of Object.entries(contents)) {
					await show(
						<Column width={300} style={{ font: '10px/20px monospace' }}>
							{[ undefined, grow ].map((height, index) =>
								<Box key={index} class_name='case'>
									{parent(index, <Box class_name={`compared${index}`} height={height} width={width} style={{ background: 'lightblue' }}>{content}</Box>)}
								</Box>
							)}
						</Column>
					)
					const description = `As a child of ${parent_name}, with width ${width_name}, containing ${content_name}, a box with grow height`
					assert.equal(rect(document.querySelector('.compared1')), rect(document.querySelector('.compared0')), `${description} has the same width and position as it would with content height.`)
					const parent_rects = [ ...document.querySelectorAll('.case') ].map(node => node.firstElementChild.getBoundingClientRect())
					assert.equal([ parent_rects[1].height, parent_rects[1].width ], [ parent_rects[0].height, parent_rects[0].width ], `${description} leaves its parent the same size as it would with content height.`)
				}
			}
		}
	}

	await act(unmount)
	return () => {}
}
