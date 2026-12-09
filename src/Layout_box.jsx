import React, {
	useContext,
	useEffect,
	useState
} from 'react'
import { join_classnames } from './lib.js'
import { content, format_length } from './length.js'
import { Box_child_context, box_child_context_value } from './Box_child_style_context.js'
import {
	compute_contain,
	contains_overflow,
	overflow_box_style,
	overflow_wrapper,
	compute_position_style_for_layout_child,
	compute_height_style_for_relative_child,
	compute_width_style_for_relative_child,
	compute_position_style_for_relative_child
} from './layout.js'
import * as align from './align.js'
import { compute_expand_height_relative } from './Expand_height.jsx'
import { padding_to_css } from './lib.js'
import { platform_scrollbar_thickness, Scrollbars, without_platform_scrollbar } from './Scrollbar.jsx'
import { same_anchor, same_layout, same_length, same_properties } from './same.js'
import { Stack_context } from './Stack.jsx'
import { identity } from './util/identity.js'

const combine_styles_as_layout_box_child = (
	height_style_as_layout_box_child,
	width_style_as_layout_box_child,
	position_style_as_layout_box_child
) => ({
	...height_style_as_layout_box_child,
	...width_style_as_layout_box_child,
	...position_style_as_layout_box_child
})

// `style_in_place` is the box's style as a layout box child, or as the content of its wrapper when it has one (see `overflow_wrapper`).
export const combine_component_styles = (
	contain,
	overflow,
	padding,
	style_as_layout_parent,
	style_in_place,
	prop_style
) => ({
	contain,
	padding,
	...overflow,
	...style_as_layout_parent,
	...style_in_place,
	...prop_style
})

const relative_child_computation_context_value = (height, width) => {
	const height_style = compute_height_style_for_relative_child (height)
	const width_style = compute_width_style_for_relative_child (width)
	return height.type === 'expand'
		? compute_expand_height_relative (height_style, width_style)
		: [ height_style, width_style, identity ]
}

const relative_child_context_value = box_child_context_value (relative_child_computation_context_value, compute_position_style_for_relative_child)

const with_default_key = (x, default_key) => x.key === null ? React.cloneElement(x, { key: default_key }) : x
const prepare_relatives = relatives =>
	relatives
		?
			<Box_child_context.Provider value={relative_child_context_value}>
				{relatives.map(with_default_key)}
			</Box_child_context.Provider>
		:
			null

/*
	Layout boxes do not know whether they are layout children or relatives, nor anything about their parent.
	A layout box must consume a function from context that interprets its props according to the parent's concerns.
	A layout box's parent provides a function that takes the child's props and returns style computed from props of the parent and the child.
	When the layout box is a relative, the parent provides a function that takes the child's props and returns relative style.

	layout box's style has 3 main parts:
		- compute_style_as_layout_box - box properties that are not relevant to its role as parent or child e.g padding
		- compute_style_as_layout_parent - box properties that are relevant to its role as layout parent
		- compute_style_as_layout_box_child - box properties that are relevant to its role as box child

	For practical/performance reasons, the code is not cleanly organized/abstracted as discussed here,
	and layout box style is also implemented with a class name:
		- layout_class_name - static style for Layout_box (child or parent), static style as layout parent (flex-direction), semantic name for inspection
*/

/*
	These are given by Box, Column, and Row, and never change:
		- layout_class_name
		- compute_style_as_layout_parent
		- use_computation_context_value
*/

/*
	Everything a layout box computes is kept from one render to the next, with what it was computed from, and computed again only when that changes.
	Props are first compared by what they mean (see `same.js`), and a prop that means the same as before is replaced by the previous value,
	so that values written inline do not cause anything to be recomputed. After that, everything is compared by identity.

	This keeps the value a box provides to its children through context the same object for as long as the box's lengths mean the same,
	which matters beyond the cost of computing it: a new context value re-renders every child that reads it, even a child within `React.memo` whose props have not changed,
	and each of those children then provides a new value to its own children, and so on, so that re-rendering any box would re-render every box within it.
	It also keeps the `style` of the element the same object while nothing in it changes, so that React does not compare it property by property.

	The cache only holds values computed from what they are stored with, so a render that React discards leaves nothing wrong in it.
*/
const unset = Symbol('unset')

const create_state = () => ({
	// A ref to the element, which is also given to the box's `Scrollbars`, and the ref given to the box (see `set_node`).
	box: { current: undefined },
	ref: unset,
	set_node: undefined,

	// The registration of this box with its `Stack`, while it has `ascended` or `descended` relatives, and what it was last given.
	stack: null,
	stack_node: null,
	stack_ascended: undefined,
	stack_descended: undefined,

	// props, and their normalized values
	height_prop: unset,
	height: unset,
	width_prop: unset,
	width: unset,
	layout_x: unset,
	layout_y: unset,
	anchor_x: unset,
	anchor_y: unset,
	overflow: unset,
	prop_style: unset,
	padding_prop: unset,
	padding: undefined,

	// computed values, and what they were computed from
	class_name: unset,
	layout_class_name: unset,
	class_replaces_scrollbar: unset,
	className: undefined,

	wrapped_overflow: unset,
	is_wrapped: undefined,

	lengths_compute: unset,
	lengths_height: unset,
	lengths_width: unset,
	lengths: undefined,

	contain_height: unset,
	contain_width: unset,
	contain_overflow: unset,
	contain: undefined,

	parent_compute: unset,
	parent_layout_x: unset,
	parent_layout_y: unset,
	style_as_layout_parent: undefined,

	position_compute: unset,
	position_anchor_x: unset,
	position_anchor_y: unset,
	position_offset_x: unset,
	position_offset_y: unset,
	position_node: unset,
	position_style: undefined,

	in_place_height: unset,
	in_place_width: unset,
	in_place_position: unset,
	style_as_layout_box_child: undefined,

	style_contain: unset,
	style_overflow: unset,
	style_padding: unset,
	style_parent: unset,
	style_in_place: unset,
	style_prop: unset,
	style: undefined,

	child_compute: unset,
	child_height: unset,
	child_width: unset,
	child_context_value: undefined,

	background_prop: unset,
	background: null,
	foreground_prop: unset,
	foreground: null
})

const anchor_default = [ 0, 0 ]
const prepare_anchor = x => x || anchor_default
const prepare_layout = x => x || align.start
const prepare_length = x => x == undefined ? content : format_length (x)
const prepare_padding = x => x && padding_to_css (x)
const prepare_tag = x => x || 'div'

/*
	The render function of a layout box. `Box`, `Column` and `Row` call it from their own render, with their own `layout_class_name`, `compute_style_as_layout_parent` and `use_computation_context_value`,
	rather than rendering a `Layout_box` element, so that each box is one component rather than two (React's work for each component is a considerable part of the work for each box).
*/
export const render_layout_box = (
	{
		ascended,
		anchor_x: prop_anchor_x,
		anchor_y: prop_anchor_y,
		background: prop_background,
		children,
		class_name,
		descended,
		element_props,
		foreground: prop_foreground,
		height: prop_height,
		layout_x: prop_layout_x,
		layout_y: prop_layout_y,
		padding: prop_padding,
		offset_x,
		offset_y,
		overflow: prop_overflow,
		style: prop_style,
		tag,
		width: prop_width,
	},
	_ref,
	layout_class_name,
	compute_style_as_layout_parent,
	use_computation_context_value
) => {

	const {
		lengths: compute_lengths_as_layout_box_child,
		position: compute_position_style_as_layout_box_child
	} = useContext(Box_child_context)
	const stack = useContext(Stack_context)
	const [ state ] = useState(create_state)

	/*
		The element is kept in `state.box.current`, and given to the ref given to the box, when React attaches or detaches it.
		The function is the same for as long as the given ref is, so React calls it only when the element changes.
	*/
	if (_ref !== state.ref) {
		state.ref = _ref
		state.set_node = node => {
			state.box.current = node
			if (typeof _ref === 'function') {
				_ref(node)
			} else if (_ref) {
				_ref.current = node
			}
		}
	}

	// props

	if (prop_height !== state.height_prop) {
		state.height_prop = prop_height
		const height = prepare_length (prop_height)
		if (!same_length (height, state.height)) {
			state.height = height
		}
	}
	if (prop_width !== state.width_prop) {
		state.width_prop = prop_width
		const width = prepare_length (prop_width)
		if (!same_length (width, state.width)) {
			state.width = width
		}
	}
	const layout_x = prepare_layout (prop_layout_x)
	if (!same_layout (layout_x, state.layout_x)) {
		state.layout_x = layout_x
	}
	const layout_y = prepare_layout (prop_layout_y)
	if (!same_layout (layout_y, state.layout_y)) {
		state.layout_y = layout_y
	}
	const anchor_x = prepare_anchor (prop_anchor_x)
	if (!same_anchor (anchor_x, state.anchor_x)) {
		state.anchor_x = anchor_x
	}
	const anchor_y = prepare_anchor (prop_anchor_y)
	if (!same_anchor (anchor_y, state.anchor_y)) {
		state.anchor_y = anchor_y
	}
	if (!same_properties (prop_overflow, state.overflow)) {
		state.overflow = prop_overflow
	}
	if (!same_properties (prop_style, state.prop_style)) {
		state.prop_style = prop_style
	}
	if (prop_padding !== state.padding_prop) {
		state.padding_prop = prop_padding
		state.padding = prepare_padding (prop_padding)
	}
	const { height, width, overflow } = state
	const Tag = prepare_tag (tag)

	// computed

	/*
		Where the platform's scrollbar would take space, it is not displayed, and one that takes no space is rendered in its place (see `Scrollbar.jsx`).
	*/
	const scrolls_x = Boolean(overflow) && overflow.overflowX === 'auto'
	const scrolls_y = Boolean(overflow) && overflow.overflowY === 'auto'
	const replaces_scrollbar = (scrolls_x || scrolls_y) && platform_scrollbar_thickness() > 0

	if (
		class_name !== state.class_name
		|| layout_class_name !== state.layout_class_name
		|| replaces_scrollbar !== state.class_replaces_scrollbar
	) {
		state.class_name = class_name
		state.layout_class_name = layout_class_name
		state.class_replaces_scrollbar = replaces_scrollbar
		state.className = join_classnames (layout_class_name, class_name, replaces_scrollbar && without_platform_scrollbar)
	}

	if (
		compute_lengths_as_layout_box_child !== state.lengths_compute
		|| height !== state.lengths_height
		|| width !== state.lengths_width
	) {
		state.lengths_compute = compute_lengths_as_layout_box_child
		state.lengths_height = height
		state.lengths_width = width
		state.lengths = compute_lengths_as_layout_box_child (height, width)
	}
	const [
		height_style_as_layout_box_child,
		width_style_as_layout_box_child,
		context_transform
	] = state.lengths

	if (height !== state.contain_height || width !== state.contain_width || overflow !== state.contain_overflow) {
		state.contain_height = height
		state.contain_width = width
		state.contain_overflow = overflow
		state.contain = compute_contain (height, width, overflow)
	}

	if (
		compute_style_as_layout_parent !== state.parent_compute
		|| state.layout_x !== state.parent_layout_x
		|| state.layout_y !== state.parent_layout_y
	) {
		state.parent_compute = compute_style_as_layout_parent
		state.parent_layout_x = state.layout_x
		state.parent_layout_y = state.layout_y
		state.style_as_layout_parent = compute_style_as_layout_parent (state.layout_x, state.layout_y)
	}

	if (
		compute_position_style_as_layout_box_child !== state.position_compute
		|| state.anchor_x !== state.position_anchor_x
		|| state.anchor_y !== state.position_anchor_y
		|| offset_x !== state.position_offset_x
		|| offset_y !== state.position_offset_y
		|| state.box.current !== state.position_node
	) {
		state.position_compute = compute_position_style_as_layout_box_child
		state.position_anchor_x = state.anchor_x
		state.position_anchor_y = state.anchor_y
		state.position_offset_x = offset_x
		state.position_offset_y = offset_y
		state.position_node = state.box.current
		state.position_style = compute_position_style_as_layout_box_child (state.anchor_x, state.anchor_y, offset_x, offset_y, state.box.current)
	}

	if (
		height_style_as_layout_box_child !== state.in_place_height
		|| width_style_as_layout_box_child !== state.in_place_width
		|| state.position_style !== state.in_place_position
	) {
		state.in_place_height = height_style_as_layout_box_child
		state.in_place_width = width_style_as_layout_box_child
		state.in_place_position = state.position_style
		state.style_as_layout_box_child = combine_styles_as_layout_box_child (
			height_style_as_layout_box_child,
			width_style_as_layout_box_child,
			state.position_style
		)
	}

	if (overflow !== state.wrapped_overflow) {
		state.wrapped_overflow = overflow
		state.is_wrapped = contains_overflow (overflow)
	}
	const { is_wrapped } = state
	const style_in_place = is_wrapped ? overflow_box_style : state.style_as_layout_box_child

	if (
		state.contain !== state.style_contain
		|| overflow !== state.style_overflow
		|| state.padding !== state.style_padding
		|| state.style_as_layout_parent !== state.style_parent
		|| style_in_place !== state.style_in_place
		|| state.prop_style !== state.style_prop
	) {
		state.style_contain = state.contain
		state.style_overflow = overflow
		state.style_padding = state.padding
		state.style_parent = state.style_as_layout_parent
		state.style_in_place = style_in_place
		state.style_prop = state.prop_style
		state.style = combine_component_styles (
			state.contain,
			overflow,
			state.padding,
			state.style_as_layout_parent,
			style_in_place,
			state.prop_style
		)
	}

	if (use_computation_context_value !== state.child_compute || height !== state.child_height || width !== state.child_width) {
		state.child_compute = use_computation_context_value
		state.child_height = height
		state.child_width = width
		state.child_context_value = box_child_context_value (use_computation_context_value (height, width), compute_position_style_for_layout_child)
	}

	if (prop_background !== state.background_prop) {
		state.background_prop = prop_background
		state.background = prepare_relatives (prop_background)
	}
	if (prop_foreground !== state.foreground_prop) {
		state.foreground_prop = prop_foreground
		state.foreground = prepare_relatives (prop_foreground)
	}

	/*
		A box is registered with its `Stack` while it has `ascended` or `descended` relatives.
		Whether it is registered, with which node, and which of its relatives the `Stack` has, is decided from the current relatives and node every time either changes:
		what is decided must not depend on which relatives a box had at some earlier render.
		A box whose node changes is registered again with the new node.
	*/
	useEffect(
		() => {
			const node = state.box.current
			if (state.stack && state.stack_node !== node) {
				state.stack.unregister()
				state.stack = null
			}
			if (!node || (!ascended?.length && !descended?.length)) {
				if (state.stack) {
					state.stack.unregister()
					state.stack = null
				}
				return
			}
			if (!state.stack) {
				state.stack = stack.register(node)
				state.stack_node = node
				state.stack_ascended = undefined
				state.stack_descended = undefined
			}
			if (ascended !== state.stack_ascended) {
				state.stack_ascended = ascended
				state.stack.update_ascendants(ascended || [])
			}
			if (descended !== state.stack_descended) {
				state.stack_descended = descended
				state.stack.update_descendants(descended || [])
			}
		},
		[ ascended, descended, state.box.current ]
	)

	useEffect(
		() => () => {
			if (state.stack) {
				state.stack.unregister()
				state.stack = null
			}
		},
		[]
	)

	const content =
		<Box_child_context.Provider value={state.child_context_value}>
			{children}
		</Box_child_context.Provider>

	return context_transform(
		is_wrapped
			?
				<div className={overflow_wrapper} style={state.style_as_layout_box_child}>
					{state.background}
					<Tag
						{...element_props}
						className={state.className}
						ref={state.set_node}
						style={state.style}
					>
						{content}
					</Tag>
					{replaces_scrollbar
						? <Scrollbars box={state.box} x={scrolls_x} y={scrolls_y}/>
						: null
					}
					{state.foreground}
				</div>
			:
				<Tag
					{...element_props}
					className={state.className}
					ref={state.set_node}
					style={state.style}
				>
					{state.background}
					{content}
					{state.foreground}
				</Tag>
	)
}
