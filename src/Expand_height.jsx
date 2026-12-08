import React, { cloneElement, useLayoutEffect, useRef } from 'react'
import { css } from '@linaria/core'
import {
	compute_height_style_for_layout_x_child,
	compute_height_style_for_layout_y_child,
	compute_height_style_for_relative_child,
	compute_style_for_expand_height_wrapper,
	compute_width_style_for_layout_x_child,
	compute_width_style_for_layout_y_child,
	compute_width_style_for_relative_child,
	supports_max_content_height
} from './layout.js'
import { distribute_expand_height } from './expand_height_distribution.js'
import { identity } from './util/identity.js'

/*
	A box with `height={expand}` is the only child of a wrapper, and the wrapper takes the place of the box in its parent.
	The wrapper is always the same size as the box, so nothing else about the box is different.

	The height of the wrapper is the height of the box's content, limited by the parent, and the wrapper is a grid with a single row and column that the box fills.
	This is what makes the height of the box definite to its children in every case, as it has to be for percentage lengths to mean anything to them.
	A box whose own height is `auto` with a `max-height` has no definite height, even when `max-height` is what determines its height.

	- The column is `100%` rather than `1fr` because that leaves the wrapper with the same minimum and maximum content width as the box.
	- As a child of a column, the row is no taller than content, because where height is distributed by `expand_height_distribution.js`,
		the wrapper can be given more height than content, and the box must not be taller than its content.
	- Otherwise, the wrapper's `max-height` is a percentage of its parent. `1fr` is the track size for which browsers account for `max-height` when the height of a grid is `auto`.
*/
const wrapper_css = `
	box-sizing: border-box;
	display: grid;
	grid-template-columns: 100%;
`

const column_child_wrapper_css = `
	${wrapper_css}
	align-content: start;
	grid-template-rows: minmax(0, max-content);
`

const column_child_wrapper = css`
	${column_child_wrapper_css}
`

// This `flex` is the default mode described in `expand_height_distribution.js`.
const distributed_column_child_wrapper = css`
	${column_child_wrapper_css}
	flex: 0 1 auto;
`

const wrapper_limited_by_parent = css`
	${wrapper_css}
	grid-template-rows: minmax(0, 1fr);
`

// The wrapper's row has a fixed minimum of 0, so this is only to be explicit that the box can be shorter than its content.
const box_height_style = { minHeight: '0' }

const Distributed_column_child_wrapper = ({ children, factor, style }) => {
	const ref = useRef()
	useLayoutEffect(
		() => distribute_expand_height(ref.current, factor),
		[ factor ]
	)
	return (
		<div className={distributed_column_child_wrapper} ref={ref} style={style}>
			{children}
		</div>
	)
}

const wrap_column_child = (parent_width, child_height, child_width) => component => {
	const { factor } = child_height.value
	const style = {
		...compute_style_for_expand_height_wrapper (factor),
		...compute_width_style_for_layout_y_child (parent_width) (child_width)
	}
	return factor > 0 && !supports_max_content_height()
		?
			<Distributed_column_child_wrapper factor={factor} style={style}>
				{component}
			</Distributed_column_child_wrapper>
		:
			<div className={column_child_wrapper} style={style}>
				{component}
			</div>
}

const wrap_row_child = (parent_height, parent_width, child_height, child_width) => component =>
	<div
		className={wrapper_limited_by_parent}
		style={{
			...compute_height_style_for_layout_x_child (parent_height) (child_height),
			...compute_width_style_for_layout_x_child (parent_width) (child_width)
		}}
	>
		{component}
	</div>

/*
	The position of a relative is in the style of the box, and has to be that of the wrapper instead.
	The percentages of its `transform` refer to its own size, which is the same for the wrapper as for the box.
*/
const wrap_relative = (height, width) => component => {
	const { left, position, top, transform, ...style } = component.props.style
	return (
		<div
			className={wrapper_limited_by_parent}
			style={{
				left,
				position,
				top,
				transform,
				...compute_height_style_for_relative_child (height),
				...compute_width_style_for_relative_child (width)
			}}
		>
			{cloneElement(component, { style: { ...style, position: 'relative' } })}
		</div>
	)
}

export const compute_expand_height_row_child = (parent_height, parent_width) => (child_height, child_width) => [
	box_height_style,
	null,
	wrap_row_child (parent_height, parent_width, child_height, child_width)
]

export const compute_expand_height_relative = (height, width) => [
	box_height_style,
	null,
	wrap_relative (height, width)
]

// TODO: expressions within this and/or the functions it calls could `useMemo`
export const use_computation_y_context_value = (height, width) =>
	(child_height, child_width) =>
		child_height.type === 'expand'
			?
				[
					box_height_style,
					null,
					wrap_column_child (width, child_height, child_width)
				]
			:
				[
					compute_height_style_for_layout_y_child (height) (child_height),
					compute_width_style_for_layout_y_child (width) (child_width),
					identity
				]
