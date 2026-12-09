import React from 'react'
import { align, Box, Column, Row, edges, fill, ratio } from '../../src/index.js'
import { act } from '../util.js'
import { assert_lengths } from '../expand.js'
import { a, Frame, kinds, lengths, mount, rect, settled } from './model.jsx'

/*
	A relative is a parent like any other, whatever its own lengths are:
	- its content length is that of its children along its axis, and of its longest child across it
	- its children with `fill` and `ratio` lengths get those from its length
	That is so whether or not its origin has padding, which is part of the origin's length.
*/

const origin = { height: 100, width: 200 }

const contents = [
	{ name: 'whose content is smaller than its origin', height: 40, width: 80 },
	{ name: 'whose content is larger than its origin', height: 150, width: 300 }
]

const cases = lengths.flatMap(length => contents.map(content => ({ length, content })))

const sum = numbers => numbers.reduce((a, b) => a + b, 0)

export default async () => {
	const { unmount, render } = await mount()

	const show = async (kind, padding, relatives) => {
		await act(() => render({
			content:
				<Frame>
					<Box class_name='origin' height={origin.height} width={origin.width} padding={padding} {...{ [kind]: relatives }}></Box>
				</Frame>
		}))
		await settled()
	}

	for (const kind of kinds) for (const [ padding, of_origin ] of [ [ undefined, '' ], [ edges(10), ' of an origin with padding' ] ]) {
		// children with `fill` and `ratio` lengths
		await show(kind, padding, cases.flatMap(({ length, content }, index) => [
			// height across the axis of the relative
			<Row key={`a${index}`} class_name={`relative a${index}`} height={length.length} width={120}>
				<Box height={content.height} width={20}></Box>
				<Box class_name={`a${index}_fill`} height={fill} width={20}></Box>
				<Box class_name={`a${index}_ratio`} height={ratio(0.5)} width={20}></Box>
			</Row>,
			// height along the axis of the relative
			<Column key={`b${index}`} class_name={`relative b${index}`} height={length.length} width={120}>
				<Box height={content.height} width={20}></Box>
				<Box class_name={`b${index}_fill`} height={fill} width={20}></Box>
			</Column>,
			// width across the axis of the relative
			<Column key={`c${index}`} class_name={`relative c${index}`} height={60} width={length.length}>
				<Box height={10} width={content.width}></Box>
				<Box class_name={`c${index}_fill`} height={10} width={fill}></Box>
				<Box class_name={`c${index}_ratio`} height={10} width={ratio(0.5)}></Box>
			</Column>,
			// width along the axis of the relative
			<Row key={`d${index}`} class_name={`relative d${index}`} height={60} width={length.length}>
				<Box height={10} width={content.width}></Box>
				<Box class_name={`d${index}_fill`} height={10} width={fill}></Box>
			</Row>
		]))
		cases.forEach(({ length, content }, index) => {
			const height = length.expected(origin.height, content.height)
			const width = length.expected(origin.width, content.width)
			const ratio_of = length => `${length.from_content ? 'none of it, because it is derived from content' : 'half of it'}`
			assert_lengths(
				[ rect(`.a${index}`).height, rect(`.a${index}_fill`).height, rect(`.a${index}_ratio`).height ],
				[ height, height, length.from_content ? 0 : 0.5 * height ],
				`${a(kind)}${of_origin} that is a row with height=${length.name}, ${content.name}, has its height, its child with height={fill} has all of it, and its child with height={ratio (0.5)} has ${ratio_of(length)}. [ height, height of fill child, height of ratio child ]:`
			)
			assert_lengths(
				[ rect(`.b${index}`).height, rect(`.b${index}_fill`).height ],
				[ height, Math.max(0, height - content.height) ],
				`${a(kind)}${of_origin} that is a column with height=${length.name}, ${content.name}, has its height, and its child with height={fill} has what the other child leaves of it. [ height, height of fill child ]:`
			)
			assert_lengths(
				[ rect(`.c${index}`).width, rect(`.c${index}_fill`).width, rect(`.c${index}_ratio`).width ],
				[ width, width, length.from_content ? 0 : 0.5 * width ],
				`${a(kind)}${of_origin} that is a column with width=${length.name}, ${content.name}, has its width, its child with width={fill} has all of it, and its child with width={ratio (0.5)} has ${ratio_of(length)}. [ width, width of fill child, width of ratio child ]:`
			)
			assert_lengths(
				[ rect(`.d${index}`).width, rect(`.d${index}_fill`).width ],
				[ width, Math.max(0, width - content.width) ],
				`${a(kind)}${of_origin} that is a row with width=${length.name}, ${content.name}, has its width, and its child with width={fill} has what the other child leaves of it. [ width, width of fill child ]:`
			)
		})

		// content of several children
		const several = [
			{ name: 'smaller than its origin', children: [ [ 20, 50 ], [ 30, 90 ] ], gap: 10 },
			{ name: 'larger than its origin', children: [ [ 60, 150 ], [ 70, 120 ], [ 10, 40 ] ], gap: 10 }
		]
		const several_cases = lengths.flatMap(length => several.map(content => ({ length, content })))
		const boxes = content => content.children.map(([ height, width ], index) => <Box key={index} height={height} width={width}></Box>)
		await show(kind, padding, several_cases.flatMap(({ length, content }, index) => [
			<Column key={`a${index}`} class_name={`relative a${index}`} height={length.length} width={length.length} layout_y={align.start({ gap: content.gap })}>
				{boxes(content)}
			</Column>,
			<Row key={`b${index}`} class_name={`relative b${index}`} height={length.length} width={length.length} layout_x={align.start({ gap: content.gap })}>
				{boxes(content)}
			</Row>
		]))
		several_cases.forEach(({ length, content }, index) => {
			const heights = content.children.map(([ height ]) => height)
			const widths = content.children.map(([ , width ]) => width)
			const gaps = content.gap * (content.children.length - 1)
			assert_lengths(
				[ rect(`.a${index}`).height, rect(`.a${index}`).width ],
				[ length.expected(origin.height, sum(heights) + gaps), length.expected(origin.width, Math.max(...widths)) ],
				`${a(kind)}${of_origin} that is a column with height and width=${length.name}, with several children and gaps that are together ${content.name}, has those lengths, for which its content height is the heights of its children and its gaps, and its content width is the width of its widest child. [ height, width ]:`
			)
			assert_lengths(
				[ rect(`.b${index}`).height, rect(`.b${index}`).width ],
				[ length.expected(origin.height, Math.max(...heights)), length.expected(origin.width, sum(widths) + gaps) ],
				`${a(kind)}${of_origin} that is a row with height and width=${length.name}, with several children and gaps that are together ${content.name}, has those lengths, for which its content height is the height of its tallest child, and its content width is the widths of its children and its gaps. [ height, width ]:`
			)
		})
		await act(() => render({}))
	}

	return unmount
}
