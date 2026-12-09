import * as assert from 'uvu/assert'
import React from 'react'
import { Box, fill, mount_to_body, overflow, ratio } from '../../src/index.js'
import { act } from '../util.js'
import { assert_lengths } from '../expand.js'
import { settled } from '../relatives/model.jsx'

/*
	The `background` and `foreground` of a box are attached to the box, and are not its content.
	So when the box clips or scrolls its content:
	- they stay where they are when the content is scrolled
	- they are not clipped with the content
	- they have no part in how far the content can be scrolled, so they cannot change the box's children either
	- the box is the same element, at the same scroll position, when they come and go
*/

// On an axis that a box clips, its content can still be scrolled by script, which is how these are all scrolled here.
const policies = [
	{ name: 'overflow.scroll ()', overflow: overflow.scroll() },
	{ name: 'overflow.scroll_y ()', overflow: overflow.scroll_y() },
	{ name: 'overflow.clip', overflow: overflow.clip }
]

const kinds = [ 'background', 'foreground' ]

const rect = selector => document.querySelector(selector).getBoundingClientRect()
const from_origin = selector => {
	const origin = rect('.origin')
	const { bottom, height, left, right, top, width } = rect(selector)
	return { height, width, left: left - origin.left, top: top - origin.top, right: right - origin.right, bottom: bottom - origin.bottom }
}

export default async () => {
	const { unmount, render } = await act(() => mount_to_body ({}) (({ content }) => content || null))

	const show = async content => {
		await act(() => render({}))
		await act(() => render({ content: <Box padding={{ top: 300, left: 300, bottom: 300, right: 300 }}>{content}</Box> }))
		await settled()
	}

	for (const policy of policies) {
		for (const kind of kinds) {
			const description = `${kind} relatives of a box with overflow={${policy.name}}`

			// they stay where they are when the content is scrolled
			{
				await show(
					<Box
						class_name='origin'
						height={100}
						width={200}
						overflow={policy.overflow}
						{...{ [kind]: [
							<Box key='all' class_name='relative all' height={fill} width={fill}></Box>,
							<Box key='corner' class_name='relative corner' height={30} width={30} anchor_x={[ 1, 1 ]} anchor_y={[ 1, 1 ]}></Box>,
							<Box key='half' class_name='relative half' height={ratio(0.5)} width={ratio(0.5)} anchor_x={[ 0.5, 0.5 ]} anchor_y={[ 0.5, 0.5 ]}></Box>
						] }}
					>
						<Box class_name='content' height={400} width={500}></Box>
					</Box>
				)
				const measure = () => [ '.all', '.corner', '.half' ].flatMap(selector => {
					const { height, width, left, top } = from_origin(selector)
					return [ height, width, left, top ]
				})
				const expected = [ 100, 200, 0, 0, 30, 30, 170, 70, 50, 100, 50, 25 ]
				assert_lengths(measure(), expected, `The ${description} have their lengths from the box and are where their anchors put them. [ height, width, left, top ] from the box, of each:`)
				document.querySelector('.origin').scrollTop = 60
				document.querySelector('.origin').scrollLeft = 40
				await settled()
				const content = from_origin('.content')
				assert_lengths([ content.left, content.top ], [ -40, -60 ], `The content of a box with overflow={${policy.name}} moves when the box is scrolled. [ left, top ] from the box:`)
				assert_lengths(measure(), expected, `The ${description} stay where they are when its content is scrolled. [ height, width, left, top ] from the box, of each:`)
			}

			// they are not clipped
			{
				await show(
					<Box
						class_name='origin'
						height={100}
						width={200}
						overflow={policy.overflow}
						{...{ [kind]: [
							<Box key='below' class_name='relative below' height={40} width={80} anchor_y={[ 0, 1 ]} style={{ background: 'orange' }}></Box>,
							<Box key='beside' class_name='relative beside' height={40} width={80} anchor_x={[ 0, 1 ]} style={{ background: 'orange' }}></Box>,
							<Box key='above' class_name='relative above' height={40} width={80} anchor_x={[ 1, 0 ]} anchor_y={[ 1, 0 ]} style={{ background: 'orange' }}></Box>
						] }}
					>
						<Box height={400} width={500}></Box>
					</Box>
				)
				for (const name of [ 'below', 'beside', 'above' ]) {
					const { left, top } = rect(`.${name}`)
					assert.ok(
						Object.is(document.elementFromPoint(left + 40, top + 20), document.querySelector(`.${name}`)),
						`One of the ${description}, placed outside of the box (${name}), is displayed.`
					)
				}
			}

			// they have no part in how far the content can be scrolled, and do not change the box's children
			for (const [ content_name, content ] of [
				[ 'content that fits', <Box class_name='content' height={fill} width={fill}></Box> ],
				[ 'content that does not fit', <Box class_name='content' height={400} width={500}></Box> ]
			]) {
				const measure = () => {
					const node = document.querySelector('.origin')
					const { height, width, left, top } = from_origin('.content')
					return [ node.scrollHeight, node.scrollWidth, node.clientHeight, node.clientWidth, height, width, left, top ]
				}
				const origin = relatives => <Box class_name='origin' height={100} width={200} overflow={policy.overflow} {...relatives}>{content}</Box>
				await show(origin({}))
				const without_relatives = measure()
				await show(origin({ [kind]: [
					<Box key='large' class_name='relative' height={500} width={600}></Box>,
					<Box key='below' class_name='relative' height={40} width={80} anchor_y={[ 0, 1 ]}></Box>,
					<Box key='beside' class_name='relative' height={ratio(3)} width={ratio(3)} anchor_x={[ 0, 1 ]}></Box>
				] }))
				assert_lengths(
					measure(),
					without_relatives,
					`A box with overflow={${policy.name}} and ${content_name} can be scrolled exactly as far, and its content is the same size in the same place, with ${kind} relatives that extend beyond the box as without them. [ scroll height, scroll width, client height, client width, then height, width, left, top of the content ]:`
				)
			}

			// the box is the same element, at the same scroll position, when they come and go
			{
				const origin = relatives =>
					<Box class_name='origin' height={100} width={200} overflow={policy.overflow} {...{ [kind]: relatives }}>
						<Box height={400} width={500}></Box>
					</Box>
				const frame = content => <Box padding={{ top: 300, left: 300, bottom: 300, right: 300 }}>{content}</Box>
				await show(origin([]))
				const node = document.querySelector('.origin')
				node.scrollTop = 60
				for (const [ change, relatives ] of [
					[ 'added', [ <Box key='all' class_name='relative' height={fill} width={fill}></Box> ] ],
					[ 'removed', [] ],
					[ 'omitted', undefined ]
				]) {
					await act(() => render({ content: frame(origin(relatives)) }))
					await settled()
					assert.ok(Object.is(document.querySelector('.origin'), node), `A box with overflow={${policy.name}} is the same element after its ${kind} relatives are ${change}.`)
					assert.equal(node.scrollTop, 60, `A box with overflow={${policy.name}} is at the same scroll position after its ${kind} relatives are ${change}.`)
				}
			}
		}

		// background is behind the content, and foreground is in front of it
		{
			const origin = (background, foreground) =>
				<Box
					class_name='origin'
					height={100}
					width={200}
					overflow={policy.overflow}
					background={background ? [ <Box key='b' class_name='relative behind' height={fill} width={fill} style={{ background: 'lightblue' }}></Box> ] : undefined}
					foreground={foreground ? [ <Box key='f' class_name='relative in_front' height={fill} width={fill} style={{ background: 'orange' }}></Box> ] : undefined}
				>
					<Box class_name='content' height={fill} width={fill} style={{ background: 'white' }}></Box>
				</Box>
			const at_center = () => {
				const { left, top } = rect('.origin')
				return document.elementFromPoint(left + 100, top + 50)
			}
			await show(origin(true, true))
			assert.ok(Object.is(at_center(), document.querySelector('.in_front')), `The foreground of a box with overflow={${policy.name}} is in front of its content.`)
			await show(origin(true, false))
			assert.ok(Object.is(at_center(), document.querySelector('.content')), `The background of a box with overflow={${policy.name}} is behind its content.`)
		}
	}

	await act(() => render({}))
	return unmount
}
