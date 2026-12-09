import React, { useLayoutEffect, useRef } from 'react'
import { define_class } from './style_sheet.js'

/*
	A scrollbar never takes space.

	Where the platform's scrollbar is displayed over the content, it is left alone.
	Where the platform's scrollbar takes space from the content, it is not displayed, and one that is displayed over the content takes its place.
	Only the bar is replaced: scrolling itself is the platform's.
	The replacement is in the same place as the platform's, and like it, is displayed whenever there is something to scroll.

	A scrollbar that takes space makes the lengths of a box's content depend on whether the content fits,
	which can also depend on those lengths, and makes them different from one platform to another.
*/

/*
	The thickness of the platform's scrollbar, which is 0 where it is displayed over the content.
	It is `undefined` until it can be measured (the document has to be rendered).
*/
let platform_thickness

export const platform_scrollbar_thickness = () => {
	if (platform_thickness === undefined && typeof document !== 'undefined') {
		const node = document.createElement('div')
		node.style.cssText = 'height: 100px; overflow: scroll; position: absolute; visibility: hidden; width: 100px;'
		document.documentElement.appendChild(node)
		const { clientWidth, offsetWidth } = node
		node.remove()
		if (offsetWidth > 0) {
			platform_thickness = offsetWidth - clientWidth
		}
	}
	return platform_thickness || 0
}

// For tests: makes `platform_scrollbar_thickness` return the given value, or measure again if given `undefined`.
export const override_platform_scrollbar_thickness = value => {
	platform_thickness = value
}

export const without_platform_scrollbar = define_class('without_platform_scrollbar', `
	scrollbar-width: none;
`, {
	'&::-webkit-scrollbar': `
		display: none;
	`
})

const bar = define_class('scrollbar', `
	position: absolute;
	touch-action: none;
	user-select: none;
	-webkit-user-select: none;
`)

const thumb = define_class('scrollbar_thumb', `
	position: absolute;
	border-radius: 100px;
	background: rgba(128, 128, 128, 0.55);
`, {
	'&:hover, &[data-dragging]': `
		background: rgba(128, 128, 128, 0.85);
	`
})

// How thick the scrollbar that takes the platform's place is, whatever the thickness of the platform's.
export const scrollbar_thickness = 10

const minimum_thumb_length = 20

// The space between the thumb and the edges of the bar, across the bar.
const thumb_inset = 2

// What differs between the two axes. `end` is the style property for the distance of the end of a bar from the edge of the box.
const axes = {
	x: {
		client_length: 'clientWidth',
		end: 'insetInlineEnd',
		scroll_length: 'scrollWidth',
		scroll_position: 'scrollLeft',
		pointer_position: 'clientX',
		rect_start: 'left',
		thumb_length: 'width',
		translate: 'translateX',
		wheel_delta: 'deltaX'
	},
	y: {
		client_length: 'clientHeight',
		end: 'bottom',
		scroll_length: 'scrollHeight',
		scroll_position: 'scrollTop',
		pointer_position: 'clientY',
		rect_start: 'top',
		thumb_length: 'height',
		translate: 'translateY',
		wheel_delta: 'deltaY'
	}
}

/*
	Where the thumb is, and how long it is, for a box at a scroll position.
	`range` is how far the box can be scrolled. `travel` is how far the thumb can move.
*/
const measure = (axis, box, bar_node) => {
	const client_length = box[axis.client_length]
	const range = box[axis.scroll_length] - client_length
	const bar_length = bar_node[axis.client_length]
	const thumb_length = range > 0
		? Math.min(bar_length, Math.max(minimum_thumb_length, bar_length * client_length / (client_length + range)))
		: bar_length
	return { client_length, range, thumb_length, travel: bar_length - thumb_length }
}

/*
	The scroll position of a box is from 0 to `range`, except where content is laid out from the far end of the axis (right to left text),
	where it is from `-range` to 0.
*/
const is_reversed = (axis, box) => axis === axes.x && getComputedStyle(box).direction === 'rtl'

const can_scroll = (axis, box) => box[axis.scroll_length] > box[axis.client_length]

/*
	`other_axis` is the other axis if the box scrolls on it too.
	While there is something to scroll on both axes, each bar ends where the other begins.
*/
const Scrollbar = ({ axis, box, other_axis, style }) => {
	const bar_ref = useRef()
	const thumb_ref = useRef()
	const drag = useRef(null)

	useLayoutEffect(
		() => {
			const box_node = box.current
			const bar_node = bar_ref.current
			const thumb_node = thumb_ref.current
			if (!box_node) {
				return
			}

			const update = () => {
				// The bar has to be displayed to be measured.
				bar_node.style.display = ''
				bar_node.style[axis.end] = (other_axis && can_scroll(other_axis, box_node) ? scrollbar_thickness : 0) + 'px'
				const { range, thumb_length, travel } = measure(axis, box_node, bar_node)
				if (range > 0) {
					const position = box_node[axis.scroll_position]
					const fraction = Math.min(1, Math.max(0, (is_reversed(axis, box_node) ? range + position : position) / range))
					thumb_node.style[axis.thumb_length] = thumb_length + 'px'
					thumb_node.style.transform = `${axis.translate}(${fraction * travel}px)`
				} else {
					// There is nothing to scroll.
					bar_node.style.display = 'none'
				}
			}

			/*
				How far the box can be scrolled changes with the box's length and with its content's length,
				which is that of its children, so each child is observed, as children come and go.
			*/
			const resize_observer = new ResizeObserver(update)
			resize_observer.observe(box_node)
			for (const child of box_node.children) {
				resize_observer.observe(child)
			}
			const mutation_observer = new MutationObserver(mutations => {
				for (const mutation of mutations) {
					for (const node of mutation.addedNodes) {
						if (node.nodeType === 1) {
							resize_observer.observe(node)
						}
					}
					for (const node of mutation.removedNodes) {
						if (node.nodeType === 1) {
							resize_observer.unobserve(node)
						}
					}
				}
				update()
			})
			mutation_observer.observe(box_node, { childList: true })

			// A wheel over the bar is not over the box, so it is passed on to the box.
			const on_wheel = event => {
				const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? box_node[axis.client_length] : 1
				box_node.scrollLeft += event.deltaX * unit
				box_node.scrollTop += event.deltaY * unit
				event.preventDefault()
			}

			box_node.addEventListener('scroll', update, { passive: true })
			bar_node.addEventListener('wheel', on_wheel, { passive: false })
			update()

			return () => {
				resize_observer.disconnect()
				mutation_observer.disconnect()
				box_node.removeEventListener('scroll', update)
				bar_node.removeEventListener('wheel', on_wheel)
			}
		},
		[ axis, box, other_axis ]
	)

	const on_pointer_down = event => {
		const box_node = box.current
		if (event.button !== 0 || !box_node) {
			return
		}
		event.preventDefault()
		const pointer = event[axis.pointer_position]
		if (event.target === thumb_ref.current) {
			// The thumb is dragged.
			drag.current = { pointer, position: box_node[axis.scroll_position] }
			thumb_ref.current.setAttribute('data-dragging', '')
			try {
				thumb_ref.current.setPointerCapture(event.pointerId)
			} catch (error) {
				// The pointer is not one that can be captured, in which case the thumb is dragged for as long as the pointer is over it.
			}
		} else {
			// The bar is pressed on one side of the thumb, which scrolls by the length of the box in that direction.
			const before_thumb = pointer < thumb_ref.current.getBoundingClientRect()[axis.rect_start]
			box_node[axis.scroll_position] += (before_thumb ? -1 : 1) * box_node[axis.client_length]
		}
	}

	const on_pointer_move = event => {
		const box_node = box.current
		if (drag.current && box_node) {
			const { range, travel } = measure(axis, box_node, bar_ref.current)
			if (travel > 0) {
				box_node[axis.scroll_position] = drag.current.position + (event[axis.pointer_position] - drag.current.pointer) * range / travel
			}
		}
	}

	const on_pointer_end = () => {
		drag.current = null
		thumb_ref.current.removeAttribute('data-dragging')
	}

	return (
		<div
			aria-hidden='true'
			className={bar}
			data-scrollbar={axis === axes.x ? 'x' : 'y'}
			onPointerDown={on_pointer_down}
			ref={bar_ref}
			style={style}
		>
			<div
				className={thumb}
				onPointerMove={on_pointer_move}
				onPointerUp={on_pointer_end}
				onPointerCancel={on_pointer_end}
				ref={thumb_ref}
				style={axis === axes.x
					? { bottom: thumb_inset, top: thumb_inset, left: 0 }
					: { left: thumb_inset, right: thumb_inset, top: 0 }
				}
			></div>
		</div>
	)
}

/*
	The scrollbars of a box, as children of its wrapper (see `overflow_wrapper`), which is the same size as the box and is not scrolled.
	`box` is a ref to the box's element. `x` and `y` are whether the box scrolls on each axis.
*/
export const Scrollbars = ({ box, x, y }) =>
	<>
		{x
			? <Scrollbar axis={axes.x} box={box} other_axis={y ? axes.y : null} style={{ bottom: 0, height: scrollbar_thickness, insetInlineStart: 0 }}/>
			: null
		}
		{y
			? <Scrollbar axis={axes.y} box={box} other_axis={x ? axes.x : null} style={{ top: 0, width: scrollbar_thickness, insetInlineEnd: 0 }}/>
			: null
		}
	</>
