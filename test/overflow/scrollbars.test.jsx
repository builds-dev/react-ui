import * as assert from 'uvu/assert'
import React from 'react'
import { Box, fill, mount_to_body, overflow } from '../../src/index.js'
import { override_platform_scrollbar_thickness, platform_scrollbar_thickness, scrollbar_thickness as thickness } from '../../src/Scrollbar.jsx'
import { act } from '../util.js'
import { assert_lengths } from '../expand.js'
import { settled } from '../relatives/model.jsx'

/*
	A scrollbar never takes space.
	Where the platform's scrollbar would, it is not displayed, and one that is displayed over the content takes its place:
	of its own thickness whatever the platform's is, along the same edges, displayed whenever there is something to scroll,
	with a thumb whose length and position show how much of the content is in view and where, and which scrolls the box when it is dragged.
*/

const rect = selector => document.querySelector(selector).getBoundingClientRect()
const bar = axis => document.querySelector(`[data-scrollbar="${axis}"]`)
const thumb = axis => bar(axis).firstElementChild
const is_displayed = node => node !== null && node.getClientRects().length > 0

// [ distance of the thumb from the start of its bar, length of the thumb ]
const thumb_y = () => [ thumb('y').getBoundingClientRect().top - bar('y').getBoundingClientRect().top, thumb('y').getBoundingClientRect().height ]
const thumb_x = () => [ thumb('x').getBoundingClientRect().left - bar('x').getBoundingClientRect().left, thumb('x').getBoundingClientRect().width ]

const pointer = (type, target, x, y) =>
	target.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, cancelable: true, clientX: x, clientY: y, pointerId: 1 }))

const frame = content => <Box padding={{ top: 100, left: 100, bottom: 100, right: 100 }}>{content}</Box>

const with_replacement = async platform_thickness => {
	override_platform_scrollbar_thickness(platform_thickness)
	const { unmount, render } = await act(() => mount_to_body ({}) (({ content }) => content || null))
	// `change` renders over what is there, and `show` renders anew, so that nothing is left scrolled.
	const change = async content => {
		await act(() => render({ content: frame(content) }))
		await settled()
	}
	const show = async content => {
		await act(() => render({}))
		await change(content)
	}
	const origin = () => document.querySelector('.origin')

	// it takes no space, and the platform's is not displayed
	for (const [ policy_name, policy ] of [ [ 'overflow.scroll ()', overflow.scroll() ], [ 'overflow.scroll_y ()', overflow.scroll_y() ], [ 'overflow.scroll_x ()', overflow.scroll_x() ] ]) {
		const measure = () => {
			const node = origin()
			const child = rect('.child')
			return [ node.offsetHeight - node.clientHeight, node.offsetWidth - node.clientWidth, child.height, child.width ]
		}
		await show(<Box class_name='origin' height={100} width={200} overflow={policy}><Box class_name='child' height={fill} width={fill}></Box></Box>)
		assert_lengths(measure(), [ 0, 0, 100, 200 ], `A box with overflow={${policy_name}} whose content fits has no space taken by a scrollbar. [ height taken, width taken, height and width of its fill child ]:`)
		await show(
			<Box class_name='origin' height={100} width={200} overflow={policy}>
				<Box class_name='child' height={fill} width={fill}></Box>
				<Box height={400} width={600}></Box>
			</Box>
		)
		assert_lengths(measure(), [ 0, 0, 0, 200 ], `A box with overflow={${policy_name}} whose content does not fit has no space taken by a scrollbar. [ height taken, width taken, height and width of its fill child ]:`)
		await act(() => render({}))
	}

	// the thumb shows how much of the content is in view, and where
	{
		await show(<Box class_name='origin' height={100} width={200} overflow={overflow.scroll_y()}><Box height={400} width={50}></Box></Box>)
		const origin_rect = rect('.origin')
		const bar_rect = bar('y').getBoundingClientRect()
		assert_lengths(
			[ bar_rect.height, bar_rect.width, bar_rect.top - origin_rect.top, bar_rect.right - origin_rect.right ],
			[ 100, thickness, 0, 0 ],
			`The scrollbar of a box that scrolls on the y axis is along its right edge, and is ${thickness} thick where the platform's is ${platform_thickness}. [ height, width, top from the box's top, right from the box's right ]:`
		)
		assert.equal(bar('x'), null, 'A box that scrolls on the y axis has no scrollbar for the x axis.')
		assert_lengths(thumb_y(), [ 0, 25 ], 'With a quarter of the content in view from its start, the thumb is a quarter of the bar, at its start. [ position, length ]:')
		origin().scrollTop = 150
		await settled()
		assert_lengths(thumb_y(), [ 37.5, 25 ], 'With the content scrolled half way, the thumb is half way along the length it can move. [ position, length ]:')
		origin().scrollTop = 300
		await settled()
		assert_lengths(thumb_y(), [ 75, 25 ], 'With the content scrolled to its end, the thumb is at the end of the bar. [ position, length ]:')
		assert_lengths([ bar('y').getBoundingClientRect().top - rect('.origin').top ], [ 0 ], 'The scrollbar stays where it is when the content is scrolled.')
	}

	// both axes
	{
		await show(<Box class_name='origin' height={100} width={200} overflow={overflow.scroll()}><Box height={400} width={600}></Box></Box>)
		const origin_rect = rect('.origin')
		const y = bar('y').getBoundingClientRect()
		const x = bar('x').getBoundingClientRect()
		assert_lengths(
			[ y.height, y.width, y.top - origin_rect.top, y.right - origin_rect.right, x.width, x.height, x.left - origin_rect.left, x.bottom - origin_rect.bottom ],
			[ 100 - thickness, thickness, 0, 0, 200 - thickness, thickness, 0, 0 ],
			'The scrollbars of a box that scrolls on both axes are along its right and bottom edges, and each ends where the other begins. [ height, width, top, right of the y bar, then width, height, left, bottom of the x bar, from those of the box ]:'
		)
		assert_lengths(thumb_y(), [ 0, Math.max(20, (100 - thickness) * 100 / 400) ], 'The y thumb is as much of its bar as the content in view is of the content, but no shorter than 20. [ position, length ]:')
		assert_lengths(thumb_x(), [ 0, (200 - thickness) * 200 / 600 ], 'The x thumb is as much of its bar as the content in view is of the content. [ position, length ]:')
		origin().scrollLeft = 400
		await settled()
		assert_lengths([ thumb_x()[0] + thumb_x()[1] ], [ 200 - thickness ], 'With the content scrolled to its end on the x axis, the x thumb is at the end of its bar.')
	}

	// displayed whenever there is something to scroll, as content and box change
	{
		const origin_with = (height, ...content_heights) =>
			<Box class_name='origin' height={height} width={200} overflow={overflow.scroll()}>
				{content_heights.map((content_height, index) => <Box key={index} height={content_height} width={50}></Box>)}
			</Box>
		await show(origin_with(100, 50))
		assert.ok(!is_displayed(bar('y')) && !is_displayed(bar('x')), 'A box that scrolls, whose content fits, displays no scrollbar.')
		await change(origin_with(100, 400))
		assert.ok(is_displayed(bar('y')) && !is_displayed(bar('x')), 'When its content becomes too tall to fit, it displays a scrollbar for the y axis only.')
		assert_lengths(thumb_y(), [ 0, 25 ], 'The thumb is a quarter of the bar when a quarter of the content is in view. [ position, length ]:')
		await change(origin_with(100, 400, 400))
		assert_lengths(thumb_y(), [ 0, 20 ], 'When a child is added, the thumb is as much of the bar as the content in view is of all the content, but no shorter than 20. [ position, length ]:')
		await change(origin_with(200, 400))
		assert_lengths(thumb_y(), [ 0, 100 ], 'When the box becomes taller, the thumb is as much of the bar as the content in view then is. [ position, length ]:')
		await change(origin_with(200, 150))
		assert.ok(!is_displayed(bar('y')), 'When its content fits again, the scrollbar is no longer displayed.')
	}

	// dragging the thumb, pressing the bar, and a wheel over the bar scroll the box
	{
		await show(<Box class_name='origin' height={100} width={200} overflow={overflow.scroll_y()}><Box height={400} width={50}></Box></Box>)
		const { left, top } = thumb('y').getBoundingClientRect()
		pointer('pointerdown', thumb('y'), left + 3, top + 10)
		pointer('pointermove', thumb('y'), left + 3, top + 10 + 37.5)
		await settled()
		assert_lengths([ origin().scrollTop ], [ 150 ], 'Dragging the thumb half of the length it can move scrolls the content half way.')
		pointer('pointermove', thumb('y'), left + 3, top + 10 + 500)
		pointer('pointerup', thumb('y'), left + 3, top + 10 + 500)
		await settled()
		assert_lengths([ origin().scrollTop, ...thumb_y() ], [ 300, 75, 25 ], 'Dragging the thumb beyond the end of the bar scrolls the content to its end. [ scroll position, thumb position, thumb length ]:')
		pointer('pointermove', thumb('y'), left + 3, top)
		await settled()
		assert_lengths([ origin().scrollTop ], [ 300 ], 'Moving the pointer over the thumb after it has been released does not scroll the content.')

		const bar_rect = bar('y').getBoundingClientRect()
		pointer('pointerdown', bar('y'), bar_rect.left + 3, bar_rect.top + 5)
		await settled()
		assert_lengths([ origin().scrollTop ], [ 200 ], 'Pressing the bar before the thumb scrolls the content back by the height of the box.')
		pointer('pointerdown', bar('y'), bar_rect.left + 3, bar_rect.bottom - 2)
		await settled()
		assert_lengths([ origin().scrollTop ], [ 300 ], 'Pressing the bar after the thumb scrolls the content on by the height of the box, as far as it goes.')

		origin().scrollTop = 0
		await settled()
		const wheel = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 50 })
		bar('y').dispatchEvent(wheel)
		await settled()
		assert_lengths([ origin().scrollTop ], [ 50 ], 'A wheel over the scrollbar scrolls the content.')
		assert.ok(wheel.defaultPrevented, 'A wheel over the scrollbar scrolls nothing else.')
	}

	// right to left
	{
		await show(
			<Box style={{ direction: 'rtl' }}>
				<Box class_name='origin' height={100} width={200} overflow={overflow.scroll()}><Box height={400} width={600}></Box></Box>
			</Box>
		)
		const origin_rect = rect('.origin')
		const y = bar('y').getBoundingClientRect()
		const x = bar('x').getBoundingClientRect()
		assert_lengths(
			[ y.left - origin_rect.left, x.right - origin_rect.right, x.width ],
			[ 0, 0, 200 - thickness ],
			'Where text is right to left, the y scrollbar is along the left edge of the box, and the x scrollbar ends where it begins. [ left of the y bar from the box\'s left, right of the x bar from the box\'s right, width of the x bar ]:'
		)
		assert_lengths([ thumb_x()[0] + thumb_x()[1] ], [ 200 - thickness ], 'Where text is right to left, the x thumb starts at the right end of its bar.')
		origin().scrollLeft = -400
		await settled()
		assert_lengths([ thumb_x()[0] ], [ 0 ], 'Where text is right to left, the x thumb is at the left end of its bar when the content is scrolled to its end.')
	}

	await act(() => render({}))
	await act(unmount)
}

const without_replacement = async () => {
	override_platform_scrollbar_thickness(0)
	const { unmount, render } = await act(() => mount_to_body ({}) (({ content }) => content || null))
	await act(() => render({ content: frame(<Box class_name='origin' height={100} width={200} overflow={overflow.scroll()}><Box height={400} width={600}></Box></Box>) }))
	await settled()
	assert.equal(document.querySelector('[data-scrollbar]'), null, 'Where the platform\'s scrollbar takes no space, no scrollbar is rendered in its place.')
	// What an element's scrollbar is when nothing changes it differs between browsers (Playwright's Firefox hides them all), so the box is compared with an element of its own.
	const ordinary = document.createElement('div')
	document.body.appendChild(ordinary)
	const ordinary_scrollbar_width = getComputedStyle(ordinary).scrollbarWidth
	ordinary.remove()
	assert.equal(getComputedStyle(document.querySelector('.origin')).scrollbarWidth, ordinary_scrollbar_width, 'Where the platform\'s scrollbar takes no space, it is left as it is.')
	await act(unmount)
}

export default async () => {
	try {
		await with_replacement(12)
		await with_replacement(17)
		await without_replacement()
		// as the platform is
		override_platform_scrollbar_thickness(undefined)
		const platform_thickness = platform_scrollbar_thickness()
		if (platform_thickness > 0) {
			await with_replacement(platform_thickness)
		}
	} finally {
		override_platform_scrollbar_thickness(undefined)
	}
	return () => {}
}
