import React from 'react'
import * as ReactDOM from 'react-dom/client'
import { Box_child_context, box_child_context_value } from './Box_child_style_context.js'
import { compute_position_style_for_layout_child } from './layout.js'
import { fill } from './length.js'
import { use_computation_x_context_value } from './Row.jsx'
import { Stack } from './Stack.jsx'

// The root is laid out as the child of a row with fill height and width.
const child_context_value = box_child_context_value (use_computation_x_context_value (fill, fill), compute_position_style_for_layout_child)

// TODO: accept only one child!
export const Ui_Context = ({ children }) => (
	<Stack>
		<Box_child_context.Provider value={child_context_value}>
			{ children }
		</Box_child_context.Provider>
	</Stack>
)
