import React from 'react'
import * as ReactDOM from 'react-dom/client'
import {
	Box_child_computation_context,
	Box_child_position_style_context
} from './Box_child_style_context.js'
import { compute_position_style_for_layout_child } from './layout.js'
import { fill } from './length.js'
import { use_computation_x_context_value } from './Row.jsx'
import { Stack } from './Stack.jsx'

// The root is laid out as the child of a row with fill height and width.
const child_computation_context_value = use_computation_x_context_value (fill, fill)

// TODO: accept only one child!
export const Ui_Context = ({ children }) => (
	<Stack>
		<Box_child_computation_context.Provider value={child_computation_context_value}>
			<Box_child_position_style_context.Provider value={compute_position_style_for_layout_child}>
				{ children }
			</Box_child_position_style_context.Provider>
		</Box_child_computation_context.Provider>
	</Stack>
)
