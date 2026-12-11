import { content } from './length.js'
import { to_css_value } from './length.js'
import { define_class } from './style_sheet.js'
import * as align from './align.js'

/*
	ratio of main axis of a content-sized parent is incoherent - the parent's size is based on the child, and the child is expressing a ratio of the parent's size.
	ratio should mean "of space determined by the parent", which in this case is 0.
*/
const compute_layout_length = (parent_length, length) =>
	length.type === 'ratio' && parent_length.type === 'grow' ? 0 : to_css_value(length)

/*
	On the cross axis of its parent, an `expand` child does not share length with siblings:
	its length is that of its content, but no more than the parent length.
	As where length is shared, a factor of 0 is no length at all.
*/
const compute_expand_limit = factor => factor > 0 ? '100%' : '0px'

const compute_style_for_cross_axis_height = (length, parent_length) => {
		const { type, value } = length
		if (type === 'grow') {
			return value.factor > 0
				?
					{
						// `alignSelf: 'stretch'` is necessary because percentage height doesn't work on children of flex rows.
						// For a child of a row, this is the style of the box's wrapper, which makes it no less than the height of its content (see `Row.jsx`).
						alignSelf: 'stretch'
					}
				:
					null
		} else if (type === 'fill') {
			return {
				// `[length_name]: 0` prevents content from growing this length.
				height: '0',
				// The desired length is instead expressed by `[min_length_name]`.
				minHeight: value.factor > 0
					? `min(100%, ${compute_layout_length(parent_length, value.maximum)})`
					: '0px'
			}
		} else if (type === 'expand') {
			return {
				maxHeight: compute_expand_limit(value.factor)
			}
		} else {
			return {
				height: compute_layout_length(parent_length, length)
			}
		}
	}

const compute_style_for_cross_axis_width = (length, parent_length) => {
	const { type, value } = length
	if (type === 'grow') {
		return value.factor > 0
			?
				{
					minWidth: '100%'
				}
			:
				null
	} else if (type === 'fill') {
		return {
			// `[length_name]: 0` prevents content from growing this length.
			width: '0',
			// The desired length is instead expressed by `[min_length_name]`.
			minWidth: value.factor > 0
				? `min(100%, ${compute_layout_length(parent_length, value.maximum)})`
				: '0px'
		}
	} else if (type === 'expand') {
		return {
			maxWidth: compute_expand_limit(value.factor)
		}
	} else {
		return {
			width: compute_layout_length(parent_length, length)
		}
	}
}

/*
	The length of a relative, which is the same on both axes, because a relative shares the length of its origin with nothing:
		px: the number of px
		ratio: the ratio of the origin length
		grow: the length of its content, but no less than the origin length
		content (`grow ({ factor: 0 })`): the length of its content
		fill: the origin length, but no greater than `maximum`
		expand: the length of its content, but no greater than the origin length
	A factor of 0 is no growth for `grow`, and no length for `fill` and `expand`. Other than that, factors mean nothing here.

	`origin_length (ratio)` is the css value of a ratio of the origin length:
	a percentage for a relative that is within its origin (`background`, `foreground`), where percentages refer to the origin,
	and otherwise (`ascended`, `descended`) a number of px, from the measured length of the origin.

	Content length is always stated (`max-content`), rather than left as `auto`:
	an absolutely positioned box with `width: auto` is made to fit between where it is placed and the far edge of its containing block,
	so the width of a relative would depend on its anchor, and a relative anchored to the far edge would be as narrow as its content can be made.
	Nothing here involves `white-space`. Text wraps where a box is narrower than the text, and a box with content width never is.

	For `height={expand}`, this is the style of the wrapper of the box (see `Expand_height.jsx`), and `height` is left as `auto` because the wrapper needs it to be.
*/
const compute_style_for_relative_length = (length_name, max_length_name, min_length_name) => origin_length => length => {
	const { type, value } = length
	if (type === 'grow') {
		return {
			[length_name]: 'max-content',
			[min_length_name]: value.factor > 0 ? origin_length (1) : 'auto'
		}
	} else if (type === 'fill') {
		/*
			The length is stated, rather than being 0 with a minimum, as it is for a layout child:
			WebKit gives the children of an absolutely positioned box whose height comes from a percentage `min-height`
			percentages of the height of its origin excluding padding.
		*/
		return {
			[length_name]: value.factor > 0
				? `min(${origin_length (1)}, ${value.maximum.type === 'ratio' ? origin_length (value.maximum.value) : to_css_value(value.maximum)})`
				: '0px'
		}
	} else if (type === 'expand') {
		const limit = value.factor > 0 ? origin_length (1) : '0px'
		return length_name === 'width'
			? { width: 'max-content', maxWidth: limit }
			: { maxHeight: limit }
	} else if (type === 'ratio') {
		return {
			[length_name]: origin_length (value)
		}
	} else {
		return {
			[length_name]: to_css_value(length)
		}
	}
}

const compute_height_style_for_relative = compute_style_for_relative_length ('height', 'maxHeight', 'minHeight')
const compute_width_style_for_relative = compute_style_for_relative_length ('width', 'maxWidth', 'minWidth')

const percentage_of_origin = ratio => ratio * 100 + '%'
const px_of_origin = origin_px => ratio => origin_px * ratio + 'px'

export const compute_position_style_for_relative_child = (
	anchor_x,
	anchor_y,
	offset_x = 0,
	offset_y = 0
) => ({
	position: 'absolute',
	left: anchor_x[1] * 100 + '%',
	top: anchor_y[1] * 100 + '%',
	transform: anchor_x[0] === 0 && anchor_y[0] === 0 && offset_x === 0 && offset_y === 0
		?
			null
		:
			`translate3d(calc(${anchor_x[0] * -100}% + ${offset_x}px), calc(${anchor_y[0] * -100}% + ${offset_y}px), 0)`
})

// relatives within their origin: `background`, `foreground`
export const compute_height_style_for_relative_child = compute_height_style_for_relative (percentage_of_origin)
export const compute_width_style_for_relative_child = compute_width_style_for_relative (percentage_of_origin)

// relatives outside of their origin, given its measured length: `ascended`, `descended`
export const compute_height_style_for_distant_relative = origin_px => compute_height_style_for_relative (px_of_origin (origin_px))
export const compute_width_style_for_distant_relative = origin_px => compute_width_style_for_relative (px_of_origin (origin_px))

/*
	The length of an `expand` child is that of its content, but no more than `factor * level`,
	where `level` is the same for all of the `expand` children of the parent, and is as great as their parent has length for.
	So a child whose content is shorter than `factor * level` leaves the difference to its `expand` siblings,
	and whatever is left when all are the length of their content is for `grow` and `fill` siblings.

	- `max-[length]: max-content` limits the length to that of content.
	- flex-basis is `factor *` the parent length, and so the children's lengths begin in proportion to factor.
	- When there is too little space for that, only `expand` children shrink, and in proportion to flex-basis, so their lengths remain in proportion to factor.
	- When there is more space than that, they grow in proportion to factor, and `expand_priority` is great enough that `grow` and `fill` siblings get none of the space until all `expand` children are the length of their content.
	- Either way, a child that reaches the length of its content stops there, and the others continue.
	- When the parent length is not definite, the flex-basis is treated as `content`.

	A factor of 0 is no length at all, whether or not the parent length is definite.
*/
export const expand_priority = 1e12

const compute_style_for_main_axis_expand = (max_length_name, min_length_name) => factor =>
	factor > 0
		?
			{
				flex: `${factor * expand_priority} 1 ${factor * 100}%`,
				[max_length_name]: 'max-content',
				[min_length_name]: '0'
			}
		:
			{
				flex: '0 0 0px',
				[min_length_name]: '0'
			}

const compute_style_for_x_main_axis_length = parent_length => length => {
		const { type, value } = length
		if (type === 'grow') {
			return {
				flex: value.factor + ' 0 auto'
			}
		} else if (type === 'fill') {
			return {
				flex: value.factor + ' 0 0',
				maxWidth: compute_layout_length(parent_length, value.maximum),
				/*
					The default minimum is `min-content`,
					which means the length will be no less than that of children,
					whereas `fill` should constrain the length to the available space,
					causing the children to overflow when there is not enough space.
				*/
				minWidth: 0
			}
		} else if (type === 'expand') {
			return compute_style_for_main_axis_expand ('maxWidth', 'minWidth') (value.factor)
		} else {
			return {
				/*
					It is important to distinguish the semantics of `flex-basis` from `width`/`height`.
					flex-basis of a child does not affect the height/width of a flex parent that gets its size from the child.
					If a child is 100px wide, then for its flex parent to wrap around it and be 100px wide, the child must express `width: 100px` rather than `flex-basis: 100px`. If the child sets its width to 100px using flex-basis, then the flex parent that gets its width from that child will be 0px wide.
				*/
				flex: '0 0 auto',
				width: compute_layout_length(parent_length, length)
			}
		}
	}

/*
	On the y axis, `expand` needs `max-height: max-content` to mean "no taller than content" on a child of a flex column.
	Chromium and WebKit implement that. Firefox (as of 158) accepts the value, but treats it as `none`: https://bugzilla.mozilla.org/show_bug.cgi?id=1672559
	Because the value is valid either way, the only way to know whether it is implemented is to try it.
	Where it is not implemented, height is distributed to `expand` children as described in `expand_height_distribution.js`.
*/
let max_content_height_is_supported
export const supports_max_content_height = () => {
	if (max_content_height_is_supported === undefined && typeof document !== 'undefined') {
		const parent = document.createElement('div')
		const child = document.createElement('div')
		const content = document.createElement('div')
		parent.style.cssText = 'display: flex; flex-direction: column; height: 2px; position: absolute; visibility: hidden;'
		child.style.cssText = 'flex: 0 0 2px; max-height: max-content;'
		content.style.cssText = 'height: 1px;'
		child.appendChild(content)
		parent.appendChild(child)
		document.documentElement.appendChild(parent)
		const height = child.offsetHeight
		parent.remove()
		/*
			The height of the child is that of its content (1) if `max-height: max-content` is implemented, and otherwise its flex-basis (2).
			It is 0 if the document is not being rendered (e.g. in an iframe that is not displayed), in which case the answer is not yet known.
		*/
		if (height > 0) {
			max_content_height_is_supported = height === 1
		}
	}
	return max_content_height_is_supported === true
}

// For tests: makes `supports_max_content_height` return the given value, or determine the actual value again if given `undefined`.
export const override_max_content_height_support = value => {
	max_content_height_is_supported = value
}

/*
	`height={expand}` is not applied to a box itself, but to a wrapper of it (see `Expand_height.jsx`).
	This is the style of the wrapper of a child of a column.
	Where `max-height: max-content` is not implemented, the wrapper's `flex` is determined by `expand_height_distribution.js`.
	In that case, `max-height: 100%` is always true of an `expand` child, but stating it is necessary:
	without it, WebKit does not shrink the wrapper when the parent has `contain: size` (which only matters to a version of WebKit in which `max-height: max-content` is not implemented).
*/
export const compute_style_for_expand_height_wrapper = factor =>
	factor > 0 && !supports_max_content_height()
		?
			{
				maxHeight: '100%',
				minHeight: '0'
			}
		:
			compute_style_for_main_axis_expand ('maxHeight', 'minHeight') (factor)

// This is the same as for the x axis, except that for `expand`, it is the style of the wrapper of the box, rather than of the box.
const compute_style_for_y_main_axis_length = parent_length => length => {
		const { type, value } = length
		if (type === 'grow') {
			return {
				flex: value.factor + ' 0 auto'
			}
		} else if (type === 'fill') {
			return {
				flex: value.factor + ' 0 0',
				maxHeight: compute_layout_length(parent_length, value.maximum),
				minHeight: 0
			}
		} else if (type === 'expand') {
			return compute_style_for_expand_height_wrapper (value.factor)
		} else {
			return {
				/*
					It is important to distinguish the semantics of `flex-basis` from `width`/`height`.
					flex-basis of a child does not affect the height/width of a flex parent that gets its size from the child.
					If a child is 100px wide, then for its flex parent to wrap around it and be 100px wide, the child must express `width: 100px` rather than `flex-basis: 100px`. If the child sets its width to 100px using flex-basis, then the flex parent that gets its width from that child will be 0px wide.
				*/
				flex: '0 0 auto',
				height: compute_layout_length(parent_length, length)
			}
		}
	}


export const compute_position_style_for_layout_child = (
	anchor_x,
	anchor_y,
	offset_x = 0,
	offset_y = 0
) => ({
	position: 'relative',
	transform: (offset_x || offset_y) && 'translate3d(' + offset_x + 'px, ' + offset_y + 'px, 0)'
})

export const compute_height_style_for_layout_x_child = parent_height => height =>
	compute_style_for_cross_axis_height(
		height,
		parent_height
	)

export const compute_width_style_for_layout_x_child = compute_style_for_x_main_axis_length // ('width', 'maxWidth', 'minWidth')

export const compute_height_style_for_layout_y_child = compute_style_for_y_main_axis_length // ('height', 'maxHeight', 'minHeight')

export const compute_width_style_for_layout_y_child = parent_width => width =>
	compute_style_for_cross_axis_width(
		width,
		parent_width
	)

// export const compute_wrap_and_length_style_for_layout_x_child = (parent_height, parent_width) => (child_height, child_width) => ({
// 	wrap: identity,
// 	style: {
// 		...compute_height_style_for_layout_x_child (parent_height, child_height),
// 		...compute_width_style_for_layout_x_child (parent_width, child_width)
// 	}
// })

// export const compute_wrap_and_length_style_for_layout_y_child = (parent_height, parent_width) => (child_height, child_width) => ({
// 	wrap: identity,
// 	style: {
// 		...compute_height_style_for_layout_y_child (parent_height, child_height),
// 		...compute_width_style_for_layout_y_child (parent_width, child_width)
// 	}
// })

const cross_axis_align = {
	'flex-start': 'flex-start',
	'center': 'center',
	'flex-end': 'flex-end',
	'space-around': 'center',
	'space-between': 'flex-start',
	'space-evenly': 'center'
}

const contains_size = length => length.type === 'px' || length.type === 'ratio'

export const compute_contain = (height, width, overflow) =>
	(overflow && overflow.overflowX === 'hidden' && overflow.overflowY === 'hidden' ? 'layout paint' : '')
		+ (height && width && contains_size (height) && contains_size (width) ? ' size' : '')

export const compute_style_for_layout_x_parent = (
	layout_x,
	layout_y
) => ({
	alignItems: cross_axis_align[layout_y.flex],
	justifyContent: layout_x.flex,
	columnGap: layout_x.gap && layout_x.gap + 'px',
})

export const compute_style_for_layout_y_parent = (
	layout_x,
	layout_y
) => ({
	alignItems: cross_axis_align[layout_x.flex],
	justifyContent: layout_y.flex,
	rowGap: layout_y.gap && layout_y.gap + 'px',
})

/*
	Overflow is about a box and its content: what happens to content that does not fit in the box.
	The `background` and `foreground` of a box are attached to the box, and are not its content,
	so they stay where they are when the content is scrolled, they are not clipped with it, and they have no part in how far it can be scrolled.

	In css, anything within an element that clips or scrolls is clipped and scrolled by it.
	So a box that clips or scrolls is rendered within a wrapper that takes its place in its parent, and its `background` and `foreground` are children of the wrapper.
	The wrapper is always the same size as the box, so nothing else about the box is different.

	The wrapper is a flex row, and the box is its only child in the flow:
	- The box grows and shrinks to the width of the wrapper, and is stretched to its height, which makes those lengths definite to the box's children whenever the wrapper's are.
	- Where the wrapper's lengths come from its content, they come from the box's, because the box can grow and shrink (`flex: 1 1 auto`) rather than having a stated width.
	- An element that clips or scrolls has no minimum length of its own. The wrapper is not one, so it keeps the minimum that the box would have had with visible overflow.
*/
export const overflow_wrapper = define_class('overflow_wrapper', `
	box-sizing: border-box;
	display: flex;
	flex-direction: row;
	align-items: stretch;
`)

// `position: relative` puts the box between its `background` and `foreground` in z order, which are positioned.
export const overflow_box_style = {
	flex: '1 1 auto',
	minHeight: '0',
	minWidth: '0',
	position: 'relative'
}

// Whether the given `overflow` clips or scrolls on either axis.
const is_contained = value => value !== undefined && value !== 'visible'
export const contains_overflow = overflow =>
	Boolean(overflow) && (is_contained(overflow.overflow) || is_contained(overflow.overflowX) || is_contained(overflow.overflowY))

export const layout_box_child_css = `
	box-sizing: border-box;
	display: flex;
`

export const column_css = `
	${layout_box_child_css}
	flex-direction: column;
`

export const box = define_class('box', column_css)

export const column = define_class('column', column_css)

export const row = define_class('row', `
	${layout_box_child_css}
	flex-direction: row;
`)
