import React from 'react'
import { Box, Column } from '../../src/index.js'
import { act } from '../util.js'
import { assert_lengths } from '../expand.js'
import { a, anchors, expected_position, Frame, kinds, lengths, mount, rect, settled } from './model.jsx'

/*
	Every combination of height and width, for every kind of relative,
	with content smaller than, larger than, and both smaller and larger than the origin, and without content,
	anchored inside of, outside of, and across the edges of the origin.

	The height and width of each relative should be what `model.js` says they mean, regardless of the other length and of the anchors,
	and each relative should be where its anchors say.
*/

const origin = { height: 100, width: 200 }

const contents = [
	{ name: 'whose content is shorter and narrower than its origin', height: 40, width: 80 },
	{ name: 'whose content is shorter and wider than its origin', height: 40, width: 300 },
	{ name: 'whose content is taller and narrower than its origin', height: 150, width: 80 },
	{ name: 'whose content is taller and wider than its origin', height: 150, width: 300 },
	{ name: 'without content', height: 0, width: 0 }
]

const cases = lengths.flatMap(height => lengths.flatMap(width => contents.map(content => ({ height, width, content }))))

export default async () => {
	const { unmount, render } = await mount()

	for (const kind of kinds) {
		for (const anchor of anchors) {
			const relatives = cases.map(({ height, width, content }, index) =>
				<Column
					key={index}
					class_name={`relative r${index}`}
					height={height.length}
					width={width.length}
					anchor_x={anchor.x}
					anchor_y={anchor.y}
				>
					{content.height > 0 ? <Box height={content.height} width={content.width}></Box> : null}
				</Column>
			)
			await act(() => render({
				content:
					<Frame>
						<Box class_name='origin' height={origin.height} width={origin.width} {...{ [kind]: relatives }}></Box>
					</Frame>
			}))
			await settled()
			const origin_rect = rect('.origin')
			cases.forEach(({ height, width, content }, index) => {
				const relative = rect(`.r${index}`)
				const expected_height = height.expected(origin.height, content.height)
				const expected_width = width.expected(origin.width, content.width)
				assert_lengths(
					[
						relative.height,
						relative.width,
						relative.left - origin_rect.left,
						relative.top - origin_rect.top
					],
					[
						expected_height,
						expected_width,
						expected_position(anchor.x, origin.width, expected_width),
						expected_position(anchor.y, origin.height, expected_height)
					],
					`${a(kind)} with height=${height.name} and width=${width.name}, ${content.name}, ${anchor.name}, has the height and width that those mean, and is where its anchors put it. [ height, width, left from origin, top from origin ]:`
				)
			})
			await act(() => render({}))
		}
	}

	return unmount
}
