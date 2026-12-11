import React from 'react'
import { Box, Column, Row, expand } from '../../src/index.js'
import { act } from '../util.js'
import { assert_lengths } from '../expand.js'
import { a, anchors, Frame, kinds, lengths, mount, rect, settled } from './model.jsx'

/*
	Content whose width is not fixed: text, which wraps where its box is narrower than it, and children with `width={expand}`.

	The content width of text is its width on one line.
	So a relative with `content` or `grow` width never wraps its text, one with `expand` width wraps it only where the origin is narrower than the text,
	and a box with a width narrower than the text wraps it, wherever that box is.
	None of that depends on the height of the relative or on its anchors.
	The content height of text is its height as wrapped.
*/

const origin = { height: 100, width: 200 }
const font = '10px/20px monospace'

// The width of text on one line, and its height at a width, from an element that is not a layout box.
const measure_text = (text, style) => {
	const node = document.createElement('div')
	node.style.cssText = `position: absolute; visibility: hidden; font: ${font}; ${style}`
	node.textContent = text
	document.body.append(node)
	const { height, width } = node.getBoundingClientRect()
	node.remove()
	return { height, width }
}
const text_width = text => measure_text(text, 'white-space: nowrap; width: max-content;').width
const text_height = (text, width) => measure_text(text, `width: ${width}px;`).height

const short_text = 'aa bb cc'
const long_text = 'aaaa bbbb cccc dddd eeee ffff gggg hhhh iiii jjjj'

/*
	`width ()` is the content width of the relative.
	`height (width)` is its content height when it has the given width.
	`children (width)` are the widths its children should have when it has the given width.
*/
const contents = [
	{
		name: 'containing text narrower than its origin',
		render: props => <Column {...props} style={{ font }}>{short_text}</Column>,
		width: () => text_width(short_text),
		height: width => text_height(short_text, width)
	},
	{
		name: 'containing text wider than its origin',
		render: props => <Column {...props} style={{ font }}>{long_text}</Column>,
		width: () => text_width(long_text),
		height: width => text_height(long_text, width)
	},
	{
		name: 'containing a box 60 wide with text wider than that',
		render: props => <Column {...props} style={{ font }}><Box width={60}>{long_text}</Box></Column>,
		width: () => 60,
		height: () => text_height(long_text, 60)
	},
	{
		name: 'that is a row of two children with width={expand}, together narrower than its origin',
		render: ({ class_name, ...props }) =>
			<Row class_name={class_name} {...props}>
				{[ 0, 1 ].map(index => <Box key={index} class_name={`${class_name.split(' ').pop()}_${index}`} width={expand}><Box height={20} width={80}></Box></Box>)}
			</Row>,
		width: () => 160,
		height: () => 20,
		children: width => [ Math.min(80, width / 2), Math.min(80, width / 2) ]
	},
	{
		name: 'that is a row of two children with width={expand}, together wider than its origin',
		render: ({ class_name, ...props }) =>
			<Row class_name={class_name} {...props}>
				{[ 0, 1 ].map(index => <Box key={index} class_name={`${class_name.split(' ').pop()}_${index}`} width={expand}><Box height={20} width={150}></Box></Box>)}
			</Row>,
		width: () => 300,
		height: () => 20,
		children: width => [ Math.min(150, width / 2), Math.min(150, width / 2) ]
	}
]

const heights = lengths.filter(({ name }) => [ '{undefined}', '{grow}', '{fill}', '{expand}', '{30}' ].includes(name))

const cases = heights.flatMap(height => lengths.flatMap(width => contents.map(content => ({ height, width, content }))))

export default async () => {
	const { unmount, render } = await mount()

	for (const kind of kinds) {
		for (const anchor of anchors) {
			const relatives = cases.map(({ height, width, content }, index) =>
				React.cloneElement(
					content.render({ class_name: `relative r${index}`, height: height.length, width: width.length, anchor_x: anchor.x, anchor_y: anchor.y }),
					{ key: index }
				)
			)
			await act(() => render({
				content:
					<Frame>
						<Box class_name='origin' height={origin.height} width={origin.width} {...{ [kind]: relatives }}></Box>
					</Frame>
			}))
			await settled()
			cases.forEach(({ height, width, content }, index) => {
				const relative = rect(`.r${index}`)
				const expected_width = width.expected(origin.width, content.width())
				const expected_height = height.expected(origin.height, content.height(expected_width))
				const description = `${a(kind)} with width=${width.name} and height=${height.name}, ${content.name}, ${anchor.name},`
				assert_lengths(
					[ relative.width, relative.height ],
					[ expected_width, expected_height ],
					`${description} has the width that means for the width of its content on one line, and the height that means for the height of its content at that width. [ width, height ]:`
				)
				if (content.children) {
					assert_lengths(
						[ 0, 1 ].map(child => rect(`.r${index}_${child}`).width),
						content.children(expected_width),
						`${description} has children that share its width. [ widths of children ]:`
					)
				}
			})
			await act(() => render({}))
		}
	}

	return unmount
}
