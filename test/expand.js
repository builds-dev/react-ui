import * as assert from 'uvu/assert'
import { content, expand, fill, grow } from '../src/index.js'

const sum = numbers => numbers.reduce((a, b) => a + b, 0)

/*
	Children are described as `{ type, factor, content, length }`:
		{ type: 'px', length }
		{ type: 'content', content }
		{ type: 'grow', factor, content }
		{ type: 'fill', factor }
		{ type: 'expand', factor, content }
	`content` is the length of what is in the child.
*/
export const to_length = child => ({
	px: () => child.length,
	content: () => content,
	grow: () => grow ({ factor: child.factor }),
	fill: () => fill ({ factor: child.factor }),
	expand: () => expand ({ factor: child.factor })
})[child.type]()

export const E = (factor, content, rest) => ({ type: 'expand', factor, content, ...rest })

/*
	The lengths that the children of a row or column of the given length should have, on its layout axis.
	This is written from the meaning of the lengths, independently of how they are implemented:

	The length of an `expand` child is that of its content, but no more than `factor * level`,
	where `level` is the same for all `expand` siblings, and as great as their parent has length for.
	`expand` children have their lengths before `grow` and `fill` children are given any of the remaining length.
*/
export const compute_expected_lengths = (children, parent_length, gap = 0) => {
	const expands = children.filter(child => child.type === 'expand')
	const claimed = sum(children.map(child =>
		child.type === 'px' ? child.length : child.type === 'content' || child.type === 'grow' ? child.content : 0
	))
	const available = parent_length - claimed - gap * (children.length - 1)
	const length_at = level => child => child.factor > 0 ? Math.min(child.content, child.factor * level) : 0
	let level = Infinity
	if (sum(expands.map(length_at (level))) > available) {
		let low = 0
		let high = Math.max(...expands.map(child => child.content / child.factor).filter(isFinite))
		for (let i = 0; i < 200; ++i) {
			const middle = (low + high) / 2
			if (sum(expands.map(length_at (middle))) > Math.max(available, 0)) {
				high = middle
			} else {
				low = middle
			}
		}
		level = low
	}
	const remaining = Math.max(0, available - sum(expands.map(length_at (level))))
	const growth_factor = sum(children.map(child => child.type === 'grow' || child.type === 'fill' ? child.factor : 0))
	const growth = child => remaining * child.factor / Math.max(growth_factor, 1)
	return children.map(child => ({
		px: () => child.length,
		content: () => child.content,
		grow: () => child.content + growth(child),
		fill: () => growth(child),
		expand: () => length_at (level) (child)
	})[child.type]())
}

const round = x => Math.round(x * 100) / 100

// Browsers lay out in units of 1/60 or 1/64 of a pixel.
export const assert_lengths = (actual, expected, message) =>
	assert.ok(
		actual.length === expected.length && expected.every((x, index) => Math.abs(x - actual[index]) <= 0.1),
		`${message} Expected ${JSON.stringify(expected.map(round))}, but got ${JSON.stringify(actual.map(round))}.`
	)

// Lengths are final by the time of paint, so wait for that before measuring.
export const painted = async () => {
	await new Promise(resolve => requestAnimationFrame(resolve))
	await new Promise(resolve => requestAnimationFrame(resolve))
}
