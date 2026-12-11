import React, { forwardRef } from 'react'
import {
	row,
	compute_style_for_layout_x_parent,
	compute_height_style_for_layout_x_child,
	compute_width_style_for_layout_x_child,
} from './layout.js'
import { compute_expand_height_row_child } from './Expand_height.jsx'
import { render_layout_box } from './Layout_box.jsx'
import { define_class } from './style_sheet.js'
import { identity } from './util/identity.js'

const row_height_fill_child_wrapper = define_class('row_height_fill_child_wrapper', `
	align-self: stretch;
`, {
	'& > *': `
		height: 100%;
	`
})

/*
	A child with `height={grow}` is the height of its content, but no less than that of the row, and its height is definite to its children.
	A stretched child of a row has a definite height, but it is the height of the row even where its content is taller,
	and a minimum of the height of its content (`min-height: max-content`) is not implemented in Firefox.
	So the box is the only child of a wrapper that takes its place in the row and is stretched to the height of the row,
	and the wrapper is a grid whose one row (`minmax(max-content, 1fr)`) is the height of the box's content, or of the wrapper where that is greater.
	The box is stretched to the height of the grid's row, so its height is definite.
	Where its content is taller than the row, the box is taller than the wrapper, which is in the row as the box would be, and the box overflows the row, as it would.
	The column is `100%` rather than `1fr` because that leaves the wrapper with the same minimum and maximum content width as the box (see `Expand_height.jsx`).
*/
const row_height_grow_child_wrapper = define_class('row_height_grow_child_wrapper', `
	box-sizing: border-box;
	display: grid;
	grid-template-columns: 100%;
	grid-template-rows: minmax(max-content, 1fr);
`)

const compute_grow_height_row_child = (height, width) => (child_height, child_width) => [
	null,
	null,
	component =>
		<div
			className={row_height_grow_child_wrapper}
			style={{
				...compute_height_style_for_layout_x_child (height) (child_height),
				...compute_width_style_for_layout_x_child (width) (child_width)
			}}
		>
			{component}
		</div>
]

const wrap = (component, parent_width, child_width) =>
	<div
		className={row_height_fill_child_wrapper}
		style={compute_width_style_for_layout_x_child (parent_width) (child_width)}
	>
		{component}
	</div>

const wrap_height_fill_child = (height, width) =>
	(child_height, child_width) =>
		child_height.type === 'fill'
			?
				[
					compute_height_style_for_layout_x_child (height) (child_height),
					null,
					component => wrap (component, width, child_width)
				]
			:
				not_wrapped
					(height, width)
					(child_height, child_width)

const not_wrapped = (height, width) => (child_height, child_width) => [
	compute_height_style_for_layout_x_child (height) (child_height),
	compute_width_style_for_layout_x_child (width) (child_width),
	identity
]

// TODO: expressions within this and/or the functions it calls could `useMemo`
export const use_computation_x_context_value = (height, width) => {
	const compute = (height.type === 'grow'
		? wrap_height_fill_child
		: not_wrapped
	)
	(height, width)
	const compute_expand_height = compute_expand_height_row_child (height, width)
	const compute_grow_height = compute_grow_height_row_child (height, width)
	return (child_height, child_width) =>
		(child_height.type === 'expand'
			? compute_expand_height
			: child_height.type === 'grow' && child_height.value.factor > 0
				? compute_grow_height
				: compute
		)
		(child_height, child_width)
}

export const Row = forwardRef((props, ref) =>
	render_layout_box(
		props,
		ref,
		row,
		compute_style_for_layout_x_parent,
		use_computation_x_context_value
	)
)
