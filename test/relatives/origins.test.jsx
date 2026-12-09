import React from 'react'
import { Box, Column, Row, edges, expand, fill, grow, overflow } from '../../src/index.js'
import { act } from '../util.js'
import { assert_lengths } from '../expand.js'
import { a, expected_position, Frame, kinds, mount, rect, settled, some_lengths } from './model.jsx'

/*
	The lengths of a relative come from the length of its origin as it is, however the origin gets its length and wherever it is,
	they follow the origin and their content when those change,
	and relatives have no effect on their origin or its children.
*/

const origin = { height: 100, width: 200 }

// Each of these is an origin that is 100 high and 200 wide.
const origins = [
	{
		name: 'has px lengths',
		render: relatives => <Box class_name='origin' height={100} width={200} {...relatives}></Box>
	},
	{
		name: 'gets its lengths from its content',
		render: relatives => <Box class_name='origin' {...relatives}><Box height={100} width={200}></Box></Box>
	},
	{
		name: 'has px lengths and padding',
		render: relatives => <Box class_name='origin' height={100} width={200} padding={edges(20)} {...relatives}></Box>
	},
	{
		name: 'gets its lengths from its content and padding',
		render: relatives => <Box class_name='origin' padding={edges(20)} {...relatives}><Box height={60} width={160}></Box></Box>
	},
	{
		name: 'is a row that gets its lengths from its children',
		render: relatives => <Row class_name='origin' {...relatives}><Box height={100} width={150}></Box><Box height={30} width={50}></Box></Row>
	},
	{
		name: 'has fill lengths',
		render: relatives => <Box height={100} width={200}><Box class_name='origin' height={fill} width={fill} {...relatives}></Box></Box>
	},
	{
		name: 'has height={expand} and is the height of its content',
		render: relatives => <Row height={300}><Box class_name='origin' height={expand} width={200} {...relatives}><Box height={100} width={10}></Box></Box></Row>
	},
	{
		name: 'has height={expand} and is the height its parent allows',
		render: relatives => <Row height={100}><Box class_name='origin' height={expand} width={200} {...relatives}><Box height={300} width={10}></Box></Box></Row>
	},
	{
		name: 'has width={expand} and is the width its parent allows',
		render: relatives => <Column width={200}><Box class_name='origin' height={100} width={expand} {...relatives}><Box height={10} width={300}></Box></Box></Column>
	},
	{
		name: 'is itself a foreground relative',
		render: relatives => <Box height={10} width={10} foreground={[ <Box key='origin' class_name='origin' height={100} width={200} anchor_x={[ 0, 1 ]} {...relatives}></Box> ]}></Box>
	},
	{
		name: 'is itself a foreground relative that gets its lengths from its content',
		render: relatives => <Box height={10} width={10} foreground={[ <Box key='origin' class_name='origin' anchor_y={[ 0, 1 ]} {...relatives}><Box height={100} width={200}></Box></Box> ]}></Box>
	},
	{
		name: 'is itself a foreground relative with height={expand}',
		render: relatives => <Box height={100} width={10} foreground={[ <Box key='origin' class_name='origin' height={expand} width={200} anchor_x={[ 0, 1 ]} {...relatives}><Box height={300} width={10}></Box></Box> ]}></Box>
	},
	{
		name: 'is itself an ascended relative',
		render: relatives => <Box height={10} width={10} ascended={[ <Box key='origin' class_name='origin' height={100} width={200} anchor_x={[ 0, 1 ]} {...relatives}></Box> ]}></Box>
	},
	{
		name: 'is itself a descended relative with height={expand}',
		render: relatives => <Box height={100} width={10} descended={[ <Box key='origin' class_name='origin' height={expand} width={200} anchor_x={[ 0, 1 ]} {...relatives}><Box height={300} width={10}></Box></Box> ]}></Box>
	},
	{
		name: 'scrolls its content and has been scrolled',
		render: relatives => <Box class_name='origin' height={100} width={200} overflow={overflow.scroll()} {...relatives}><Box height={400} width={500}></Box></Box>,
		prepare: () => {
			document.querySelector('.origin').scrollTop = 120
			document.querySelector('.origin').scrollLeft = 90
		}
	},
	{
		name: 'scrolls its content on one axis',
		render: relatives => <Box class_name='origin' height={100} width={200} overflow={overflow.scroll_y()} {...relatives}><Box height={400} width={500}></Box></Box>
	},
	{
		name: 'clips its content',
		render: relatives => <Box class_name='origin' height={100} width={200} overflow={overflow.clip} {...relatives}><Box height={400} width={500}></Box></Box>
	},
	{
		name: 'clips its content and has padding',
		render: relatives => <Box class_name='origin' height={100} width={200} padding={edges(20)} overflow={overflow.clip} {...relatives}><Box height={400} width={500}></Box></Box>
	},
	{
		name: 'has height={expand}, scrolls its content, and is the height its parent allows',
		render: relatives => <Column height={100}><Box class_name='origin' height={expand} width={200} overflow={overflow.scroll_y()} {...relatives}><Box height={300} width={10}></Box></Box></Column>
	},
	{
		name: 'is itself a foreground relative that scrolls its content',
		render: relatives => <Box height={10} width={10} foreground={[ <Box key='origin' class_name='origin' height={100} width={200} anchor_x={[ 0, 1 ]} overflow={overflow.scroll()} {...relatives}><Box height={400} width={500}></Box></Box> ]}></Box>
	},
	{
		name: 'is within a box that has been scrolled',
		render: relatives =>
			<Box class_name='scroller' height={150} width={250} overflow={overflow.scroll()}>
				<Box height={600} width={600} padding={{ top: 200, left: 200 }}>
					<Box class_name='origin' height={100} width={200} {...relatives}></Box>
				</Box>
			</Box>,
		prepare: () => {
			document.querySelector('.scroller').scrollTop = 120
			document.querySelector('.scroller').scrollLeft = 90
		}
	}
]

const contents = [
	{ name: 'whose content is smaller than its origin', height: 40, width: 80 },
	{ name: 'whose content is larger than its origin', height: 150, width: 300 }
]

const cases = some_lengths.flatMap(length => contents.map(content => ({ length, content })))

const anchor_x = [ 0.5, 0.5 ]
const anchor_y = [ 1, 0 ]

const relative_columns = content_of => cases.map((c, index) =>
	<Column key={index} class_name={`relative r${index}`} height={c.length.length} width={c.length.length} anchor_x={anchor_x} anchor_y={anchor_y}>
		<Box height={content_of(c).height} width={content_of(c).width}></Box>
	</Column>
)

export default async () => {
	const { unmount, render } = await mount()

	const show = async content => {
		await act(() => render({ content: <Frame>{content}</Frame> }))
		await settled()
	}

	const assert_relatives = (origin, content_of, description) => {
		const origin_rect = rect('.origin')
		cases.forEach((c, index) => {
			const relative = rect(`.r${index}`)
			const height = c.length.expected(origin.height, content_of(c).height)
			const width = c.length.expected(origin.width, content_of(c).width)
			assert_lengths(
				[ relative.height, relative.width, relative.left - origin_rect.left, relative.top - origin_rect.top ],
				[ height, width, expected_position(anchor_x, origin.width, width), expected_position(anchor_y, origin.height, height) ],
				`${description(c)} [ height, width, left from origin, top from origin ]:`
			)
		})
	}

	for (const kind of kinds) {
		// kinds of origin
		for (const { name, render: render_origin, prepare } of origins) {
			await show(render_origin({ [kind]: relative_columns(c => c.content) }))
			if (prepare) {
				prepare()
				await settled()
			}
			const origin_rect = rect('.origin')
			assert_lengths([ origin_rect.height, origin_rect.width ], [ origin.height, origin.width ], `An origin that ${name} is 100 high and 200 wide.`)
			assert_relatives(
				origin,
				c => c.content,
				c => `${a(kind)} with height and width=${c.length.name}, ${c.content.name}, of an origin that ${name}, has the height and width that those mean for the height and width of its origin, and is where its anchors put it.`
			)
			await act(() => render({}))
		}

		// the origin changes
		for (const size of [ { height: 100, width: 200 }, { height: 150, width: 320 }, { height: 60, width: 90 } ]) {
			await show(<Box class_name='origin' height={size.height} width={size.width} {...{ [kind]: relative_columns(c => c.content) }}></Box>)
			assert_relatives(
				size,
				c => c.content,
				c => `${a(kind)} with height and width=${c.length.name}, ${c.content.name}, has the height and width that those mean, and is where its anchors put it, after its origin has become ${size.height} high and ${size.width} wide.`
			)
		}

		// the content changes
		for (const k of [ 0.5, 2, 1 ]) {
			const content_of = c => ({ height: c.content.height * k, width: c.content.width * k })
			await show(<Box class_name='origin' height={origin.height} width={origin.width} {...{ [kind]: relative_columns(content_of) }}></Box>)
			assert_relatives(
				origin,
				content_of,
				c => `${a(kind)} with height and width=${c.length.name} has the height and width that those mean, and is where its anchors put it, after its content has become ${content_of(c).height} high and ${content_of(c).width} wide.`
			)
		}
		await act(() => render({}))

		// relatives have no effect on their origin or its children
		const large_relatives = [
			<Box key='a' class_name='relative' height={500} width={500}></Box>,
			<Box key='b' class_name='relative' anchor_x={[ 0, 1 ]} anchor_y={[ 0, 1 ]}><Box height={500} width={500}></Box></Box>,
			<Box key='c' class_name='relative' height={expand} width={fill} anchor_x={[ 1, 0 ]}><Box height={500} width={500}></Box></Box>
		]
		const affected = [
			{
				name: 'gets its lengths from its content',
				render: relatives => <Box class_name='origin' {...relatives}><Box class_name='child' height={100} width={200}></Box></Box>
			},
			{
				name: 'is a row that gets its lengths from its children',
				render: relatives => <Row class_name='origin' {...relatives}><Box class_name='child' height={100} width={200}></Box><Box height={fill} width={30}></Box></Row>
			},
			{
				name: 'has expand lengths',
				render: relatives => <Column height={150} width={300}><Box class_name='origin' height={expand} width={expand} {...relatives}><Box class_name='child' height={100} width={200}></Box></Box></Column>
			},
			{
				name: 'has grow lengths',
				render: relatives => <Row height={150} width={300}><Box class_name='origin' height={grow} width={grow} {...relatives}><Box class_name='child' height={100} width={200}></Box></Box></Row>
			}
		]
		for (const { name, render: render_origin } of affected) {
			const measure = () => [ '.origin', '.child' ].flatMap(selector => {
				const { height, left, top, width } = rect(selector)
				return [ height, width, left, top ]
			})
			await show(render_origin({}))
			const without_relatives = measure()
			await act(() => render({}))
			await show(render_origin({ [kind]: large_relatives }))
			assert_lengths(
				measure(),
				without_relatives,
				`An origin that ${name}, and its child, have the same size and position with ${kind} relatives larger than the origin as without them. [ height, width, left, top of the origin, then of its child ]:`
			)
			await act(() => render({}))
		}
	}

	return unmount
}
