import { expand_priority } from './layout.js'

/*
	Distribution of height among `height={expand}` children of a column,
	for browsers in which `max-height: max-content` is not implemented for children of a flex column (see `supports_max_content_height`).

	Without that, a flex child can not be both limited to the height of its content and share height with its siblings,
	so the css alone can only express a child that is one or the other. That is enough when a column has a single `expand` child.
	When there are more, each of them is put in one of three modes, and the browser still computes every length:

		default (no inline style): `flex: 0 1 auto`
			The height of content. This is correct for all of the children as long as they fit in the column.
			If they do not fit, the browser shrinks them, their lengths change, and that is the signal to distribute.

		rigid: `flex: 0 0 auto`
			The height of content. For a child whose content is no taller than its portion.

		cut: `flex: [factor * expand_priority] 0 0%`
			A portion of the height that remains, in proportion to factor. For a child whose content is taller than its portion.
			`expand_priority` is great enough that siblings that are not `expand` (`fill`, `grow`) get none of that height.
			The flex-basis is a percentage rather than `0px` so that it is treated as `content` when the height of the column is determined by its content.

	The wrapper of each child is a grid whose row is no taller than content, so a child in `cut` mode whose content is shorter than its portion is the height of its content,
	leaving its wrapper taller than it. That difference is how it is known that the child should be `rigid`, without measuring content.

	The modes are only wrong after something changes the lengths involved, and every such change resizes a wrapper or a child, so observing those is sufficient.
	Lengths are observed after layout and before paint, so what is painted is always correct.
*/


// Lengths are in css pixels and browsers lay out in smaller units (1/60 or 1/64), so comparisons need some tolerance.
const tolerance = 0.05

const columns = new WeakMap()
const factors = new WeakMap()
const modes = new WeakMap()

const height = node => node.getBoundingClientRect().height

const sum = numbers => numbers.reduce((a, b) => a + b, 0)

const depth = node => {
	let depth = 0
	while ((node = node.parentNode)) {
		++depth
	}
	return depth
}

const set_mode = (wrapper, mode) => {
	if (modes.get(wrapper) !== mode) {
		modes.set(wrapper, mode)
		wrapper.style.flex = mode === 'cut'
			? `${factors.get(wrapper) * expand_priority} 0 0%`
			: mode === 'rigid' ? '0 0 auto' : ''
	}
}

/*
	Each item is the height of its content (`limit`), but no more than `factor * level`.
	This finds the level at which the items take up the available height, which is `Infinity` when all of the items fit at the height of their content.
*/
const find_level = (items, available) => {
	const sorted = [ ...items ].sort((a, b) => a.limit / a.factor - b.limit / b.factor)
	let remaining = available
	let weight = sum(sorted.map(item => item.factor))
	for (const item of sorted) {
		const level = remaining / weight
		if (item.limit <= item.factor * level) {
			remaining -= item.limit
			weight -= item.factor
		} else {
			return Math.max(0, level)
		}
	}
	return Infinity
}

// Returns whether any mode was changed.
const distribute = column => {
	const state = columns.get(column)
	if (!state) {
		return false
	}
	const wrappers = [ ...state.wrappers ]
	if (wrappers.length < 2) {
		wrappers.forEach(wrapper => set_mode(wrapper, undefined))
		state.distributed = false
		return false
	}
	let changed = false
	// Each pass can reveal that more children are shorter than their portion, so this can take as many passes as there are children.
	for (let pass = 0; pass < wrappers.length + 3; ++pass) {
		if (!state.distributed) {
			// All are in default mode. Find out whether the browser has shrunk them by comparing with their heights when they can not shrink.
			const shrunk = wrappers.map(height)
			wrappers.forEach(wrapper => set_mode(wrapper, 'rigid'))
			const content = wrappers.map(height)
			if (content.every((x, index) => x - shrunk[index] <= tolerance)) {
				wrappers.forEach(wrapper => set_mode(wrapper, undefined))
				return changed
			}
			// When the browser shrinks them, they take up exactly the height that is available to them.
			const level = find_level(
				wrappers.map((wrapper, index) => ({ factor: factors.get(wrapper), limit: content[index] })),
				sum(shrunk)
			)
			wrappers.forEach((wrapper, index) =>
				set_mode(wrapper, factors.get(wrapper) * level < content[index] - tolerance ? 'cut' : 'rigid')
			)
			state.distributed = true
			changed = true
		} else {
			const items = wrappers.map(wrapper => {
				const outer = height(wrapper)
				const inner = height(wrapper.firstElementChild)
				return {
					factor: factors.get(wrapper),
					// The height of content is known unless the child is cut and fills its wrapper.
					limit: modes.get(wrapper) === 'rigid'
						? outer
						: inner < outer - tolerance ? inner : Infinity,
					mode: modes.get(wrapper),
					outer,
					wrapper
				}
			})
			const level = find_level(items, sum(items.map(item => item.outer)))
			const next = items.map(item =>
				item.limit === Infinity || item.factor * level < item.limit - tolerance ? 'cut' : 'rigid'
			)
			if (next.every(mode => mode === 'rigid')) {
				// None is known to be taller than its portion, so the default mode applies, and the next pass finds out whether they fit.
				wrappers.forEach(wrapper => set_mode(wrapper, undefined))
				state.distributed = false
				changed = true
				continue
			}
			if (next.every((mode, index) => mode === items[index].mode)) {
				return changed
			}
			items.forEach((item, index) => set_mode(item.wrapper, next[index]))
			changed = true
		}
	}
	return changed
}

let observer
let paused
const get_observer = () => {
	if (!observer) {
		paused = new Set()
		observer = new ResizeObserver(entries => {
			const affected = new Set()
			for (const { target } of entries) {
				const wrapper = factors.has(target) ? target : target.parentNode
				if (wrapper && columns.has(wrapper.parentNode)) {
					affected.add(wrapper.parentNode)
				}
			}
			// A column within an `expand` child of another column depends on the distribution of the outer column.
			const outermost_first = [ ...affected ].sort((a, b) => depth(a) - depth(b))
			for (const column of outermost_first) {
				if (distribute(column)) {
					/*
						The lengths of observed nodes have just been changed, during the delivery of observations.
						The browser would report that as an error ("ResizeObserver loop completed with undelivered notifications") and observe the change on the next frame.
						Nothing needs to be observed until then, so observation is paused until then instead.
					*/
					if (paused.size === 0) {
						requestAnimationFrame(() => {
							for (const wrapper of paused) {
								const state = columns.get(wrapper.parentNode)
								if (state && state.wrappers.has(wrapper) && state.wrappers.size > 1) {
									observe(wrapper)
								}
							}
							paused.clear()
						})
					}
					for (const wrapper of columns.get(column).wrappers) {
						unobserve(wrapper)
						paused.add(wrapper)
					}
				}
			}
		})
	}
	return observer
}

const observe = wrapper => {
	get_observer().observe(wrapper)
	get_observer().observe(wrapper.firstElementChild)
}

const unobserve = wrapper => {
	get_observer().unobserve(wrapper)
	if (wrapper.firstElementChild) {
		get_observer().unobserve(wrapper.firstElementChild)
	}
}

/*
	`wrapper` is the wrapper of a `height={expand}` child of a column and must be in the dom.
	Returns a function that ends the distribution of height to it.
*/
export const distribute_expand_height = (wrapper, factor) => {
	const column = wrapper.parentNode
	let state = columns.get(column)
	if (!state) {
		state = { distributed: false, wrappers: new Set() }
		columns.set(column, state)
	}
	state.wrappers.add(wrapper)
	factors.set(wrapper, factor)
	// A single `expand` child needs nothing more than its css, so nothing is observed until there is more than one.
	if (state.wrappers.size === 2) {
		state.wrappers.forEach(observe)
	} else if (state.wrappers.size > 2) {
		observe(wrapper)
	}
	distribute(column)
	return () => {
		state.wrappers.delete(wrapper)
		if (observer) {
			unobserve(wrapper)
			paused.delete(wrapper)
			if (state.wrappers.size === 1) {
				state.wrappers.forEach(unobserve)
			}
		}
		set_mode(wrapper, undefined)
		modes.delete(wrapper)
		factors.delete(wrapper)
		if (state.wrappers.size === 0) {
			columns.delete(column)
		}
		// The wrapper may be about to be removed from the dom, so this waits until that has happened, which is still before paint.
		queueMicrotask(() => distribute(column))
	}
}
