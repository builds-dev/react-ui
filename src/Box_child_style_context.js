import { createContext } from 'react'

/*
	What a parent gives each of its layout boxes: how to compute the style of the box as its child, from the box's props.
		lengths: (height, width) => [ height_style, width_style, transform ]
			`transform` takes the box's element and returns what takes its place in the parent: the element, or a wrapper of it.
		position: (anchor_x, anchor_y, offset_x, offset_y, node) => position_style
	These are one context rather than one each, so that a box provides one rather than two to its children (each is a component for React to process).
	A value is kept the same object for as long as what it computes is the same (see `Layout_box.jsx`).
*/
export const Box_child_context = createContext()

export const box_child_context_value = (lengths, position) => ({ lengths, position })
