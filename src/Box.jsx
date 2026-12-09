import { forwardRef } from 'react'
import {
	box,
	compute_style_for_layout_y_parent
} from './layout.js'
import { use_computation_y_context_value } from './Expand_height.jsx'
import { render_layout_box } from './Layout_box.jsx'

/*
	TODO: limit to one child: {React.Children.only(props.children)}
	Multiple words of text count as multiple children, so text cannot be direct children if this is in place.
*/
export const Box = forwardRef((props, ref) =>
	render_layout_box(
		props,
		ref,
		box,
		compute_style_for_layout_y_parent,
		use_computation_y_context_value
	)
)
