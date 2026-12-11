import { forwardRef } from 'react'
import {
	column,
	compute_style_for_layout_y_parent
} from './layout.js'
import { use_computation_y_context_value } from './Expand_height.jsx'
import { render_layout_box } from './Layout_box.jsx'

export const Column = forwardRef((props, ref) =>
	render_layout_box(
		props,
		ref,
		column,
		compute_style_for_layout_y_parent,
		use_computation_y_context_value
	)
)
