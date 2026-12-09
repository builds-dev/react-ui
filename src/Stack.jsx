import { createRoot } from 'react-dom/client'
import React, {
	cloneElement,
	createContext,
	useEffect,
	useRef,
	useState
} from 'react'
import { map, map_all } from './util/react.js'
import { compute_expand_height_relative } from './Expand_height.jsx'
import {
	compute_height_style_for_distant_relative,
	compute_width_style_for_distant_relative
} from './layout.js'
import { Box_child_context, box_child_context_value } from './Box_child_style_context.js'
import { identity } from './util/identity.js'

const random_id = () =>
  window.crypto.getRandomValues(new Uint32Array(1))
		[0]
		.toString(16)

export const Stack_context = createContext()

const find_insert_index = (nodes, node) => {
	let i = nodes.size
	while (i > 0) {
		const x = node.compareDocumentPosition(nodes.get(i - 1))
		if (x & Node.DOCUMENT_POSITION_PRECEDING) {
			break
		}
		--i
	}
	return i
}

const assign_keys = elements =>
	elements
		.map((x, index) =>
			x
				? x.key === null ? cloneElement(x, { key: index }) : x
				: null
		)

/*
	The boxes that have `ascended` or `descended` relatives are measured every frame, so that their relatives follow them wherever they go.
	One loop measures all of them, rather than one loop for each, which cost a callback for each box every frame.
	Nothing changes layout between the measurements of one frame, so each node is measured once per frame however many need it
	(every member of a `Stack` needs the position of the `Stack`'s origin).
*/
const followers = new Set()
const frame_rects = new Map()
let frame_request_id = null

const measure = node => {
	let rect = frame_rects.get(node)
	if (rect === undefined) {
		rect = node.getBoundingClientRect()
		frame_rects.set(node, rect)
	}
	return rect
}

const on_frame = () => {
	frame_request_id = null
	for (const follower of followers) {
		try {
			follower()
		} catch (error) {
			// As when each box had a loop of its own: one whose measurement fails is no longer followed, the others still are, and the error is still reported.
			followers.delete(follower)
			if (typeof reportError === 'function') {
				reportError(error)
			} else {
				setTimeout(() => { throw error })
			}
		}
	}
	frame_rects.clear()
	if (followers.size > 0 && frame_request_id === null) {
		frame_request_id = window.requestAnimationFrame(on_frame)
	}
}

// Calls `follower` every frame, from the next one, until the returned function is called.
const follow = follower => {
	followers.add(follower)
	if (frame_request_id === null) {
		frame_request_id = window.requestAnimationFrame(on_frame)
	}
	return () => {
		followers.delete(follower)
		if (followers.size === 0 && frame_request_id !== null) {
			window.cancelAnimationFrame(frame_request_id)
			frame_request_id = null
		}
	}
}

const Representative = ({ node, origin_node, children }) => {
	const [ node_height, set_node_height ] = useState(0)
	const [ node_width, set_node_width ] = useState(0)
	const [ position_offset, set_position_offset ] = useState(null)

	useEffect(
		() => {
			if (!node) {
				return
			}
			let cached_rect = {}
			let cached_origin_rect = {}
			return follow(() => {
				const rect = measure(node)
				const origin_rect = measure(origin_node)
				if (rect.height !== cached_rect.height) {
					set_node_height(rect.height)
				}
				if (rect.width !== cached_rect.width) {
					set_node_width(rect.width)
				}
				if (rect.left !== cached_rect.left || rect.top !== cached_rect.top || origin_rect.left !== cached_origin_rect.left || origin_rect.top !== cached_origin_rect.top) {
					set_position_offset({ left: rect.left - origin_rect.left, top: rect.top - origin_rect.top })
				}
				cached_rect = rect
				cached_origin_rect = origin_rect
			})
		},
		[ node ]
	)

	const box_child_height_style_context_value = map
		(compute_height_style_for_distant_relative)
		(node_height)

	const box_child_width_style_context_value = map
		(compute_width_style_for_distant_relative)
		(node_width)

	const box_child_position_style_context_value = map_all
		((position_offset, parent_height, parent_width) => (anchor_x, anchor_y, offset_x = 0, offset_y = 0, ref) =>
			position_offset === null
				? { display: 'none' }
				:
					{
						position: 'absolute',
						transform: `translate3d(calc(${anchor_x[0] * -100}% + ${position_offset.left + (parent_width * anchor_x[1]) + offset_x}px), calc(${anchor_y[0] * -100}% + ${position_offset.top + (parent_height * anchor_y[1]) + offset_y}px), 0)`
					}
		)
		(position_offset, node_height, node_width)

	// The same function for as long as the measured lengths of the origin are the same, so that the relatives are not re-rendered for nothing (see `Layout_box.jsx`).
	const child_computation_context_value = map_all
		((height_style_for, width_style_for) => (height, width) => {
			const height_style = height_style_for (height)
			const width_style = width_style_for (width)
			return height.type === 'expand'
				? compute_expand_height_relative (height_style, width_style)
				: [ height_style, width_style, identity ]
		})
		(box_child_height_style_context_value, box_child_width_style_context_value)

	const child_context_value = map_all
		(box_child_context_value)
		(child_computation_context_value, box_child_position_style_context_value)

	return (
		<Box_child_context.Provider value={child_context_value}>
			{children}
		</Box_child_context.Provider>
	)
}

export const Stack = ({ children }) => {
	const stack_dom_ref = useRef()
	const [ ascendants, set_ascendants ] = useState([])
	const [ descendants, set_descendants ] = useState([])

	const [ state ] = useState(() => {
		const state = {
			ascendant_groups: [],
			descendant_groups: [],
			indexes: new Map(),
			/*
				`initializing` is used to avoid comparing dom nodes to determine the index of a component when a component registers during the first render of a `Stack`.
				During the first render, every call to `register` should be for a subsequent component in the source order, so it will just use the next index.
			*/
			initializing: true,
			members: new Map(),
			register: node => {
				const id = random_id()

				/*
				const index = state.members.size === 0
					? 0
					: find_insert_index (state.indexes, node)
				*/

				const index = state.initializing
					? state.members.size
					: find_insert_index(state.indexes, node)

				for (let i = state.members.size - 1; i >= index; --i) {
					const node = state.indexes.get(i)
					const index = i + 1
					state.members.set(node, index)
					state.indexes.set(index, node)
					state.ascendant_groups[index] = state.ascendant_groups[i]
					state.descendant_groups[index] = state.descendant_groups[i]
				}

				state.members.set(node, index)
				state.indexes.set(index, node)
				/*
					The groups at `index` were copied to `index + 1` above, and belong to the member that was at `index`.
					A member that registers for only one of ascendants and descendants never replaces the other, so both are cleared here;
					otherwise the group of the other member would be rendered twice, with the same key.
				*/
				state.ascendant_groups[index] = undefined
				state.descendant_groups[index] = undefined

				return {
					update_ascendants: ascendants => {
						const index = state.members.get(node)
						// A box with no ascendants (but some descendants) has no group, rather than an empty one, which would still follow the box from frame to frame.
						state.ascendant_groups[index] = ascendants.length
							? <Representative key={id} node={node} origin_node={stack_dom_ref.current.parentNode}>{assign_keys(ascendants)}</Representative>
							: undefined
						set_ascendants(state.ascendant_groups.flat())
					},
					update_descendants: descendants => {
						const index = state.members.get(node)
						state.descendant_groups[index] = descendants.length
							? <Representative key={id} node={node} origin_node={stack_dom_ref.current.parentNode}>{assign_keys(descendants)}</Representative>
							: undefined
						set_descendants(state.descendant_groups.flat())
					},
					unregister: () => {
						const index = state.members.get(node)
						state.members.delete(node)
						state.indexes.delete(index)
						for (let i = index; i < state.members.size; ++i) {
							const node = state.indexes.get(i + 1)
							state.members.set(node, i)
							state.indexes.set(i, node)
							state.indexes.delete(i + 1)
							state.ascendant_groups[i] = state.ascendant_groups[i + 1]
							state.descendant_groups[i] = state.descendant_groups[i + 1]
						}
						state.ascendant_groups.pop()
						state.descendant_groups.pop()
						set_ascendants(state.ascendant_groups.flat())
						set_descendants(state.descendant_groups.flat())
					}
				}
			}
		}

		return state
	})

	useEffect(() => {
		state.initializing = false
	}, [ state ])

	return (
		<>
			<div style={{ display: 'none' }} ref={stack_dom_ref}></div>
			<Stack_context.Provider value={state}>
				{descendants.length
					?
						<Stack>{descendants}</Stack>
					:
						null
				}
				{children}
				{ascendants.length
					?
						<Stack>{ascendants}</Stack>
					:
						null
				}
			</Stack_context.Provider>
		</>
	)
}
