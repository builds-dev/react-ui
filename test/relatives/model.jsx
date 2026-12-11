import React from 'react'
import { Box, content, expand, fill, grow, mount_to_body, ratio } from '../../src/index.js'
import { act } from '../util.js'

/*
	What each length means for a relative, written from the definitions in the README, independently of how they are implemented.

	A relative shares the length of its origin with nothing, so on either axis:
		px: the number of px
		ratio: the ratio of the origin length
		content (the default): the length of its content
		grow: the length of its content, but no less than the origin length
		fill: the origin length, but no greater than `maximum`
		expand: the length of its content, but no greater than the origin length
	A factor of 0 is no growth for `grow`, and no length for `fill` and `expand`. Other than that, factors mean nothing to a relative.

	`expected (origin, content)` is the length a relative should have on an axis, given the lengths of its origin and of its content on that axis.
	`from_content` is whether the length is one that is derived from content, of which a ratio is always 0.
*/
const L = (name, length, expected, from_content = false) => ({ name, length, expected, from_content })

const content_length = (origin, content) => content
const grown_length = (origin, content) => Math.max(origin, content)
const origin_length = origin => origin
const expanded_length = (origin, content) => Math.min(origin, content)
const no_length = () => 0

export const lengths = [
	L('{30}', 30, () => 30),
	L('{250}', 250, () => 250),
	L('{ratio (0.5)}', ratio(0.5), origin => 0.5 * origin),
	L('{ratio (2)}', ratio(2), origin => 2 * origin),
	L('{undefined}', undefined, content_length, true),
	L('{content}', content, content_length, true),
	L('{grow}', grow, grown_length, true),
	L('{grow ({ factor: 3 })}', grow ({ factor: 3 }), grown_length, true),
	L('{fill}', fill, origin_length),
	L('{fill ({ factor: 3 })}', fill ({ factor: 3 }), origin_length),
	L('{fill ({ factor: 0 })}', fill ({ factor: 0 }), no_length),
	L('{fill ({ maximum: 50 })}', fill ({ maximum: 50 }), origin => Math.min(origin, 50)),
	L('{fill ({ maximum: 500 })}', fill ({ maximum: 500 }), origin => Math.min(origin, 500)),
	L('{fill ({ maximum: ratio (0.5) })}', fill ({ maximum: ratio(0.5) }), origin => Math.min(origin, 0.5 * origin)),
	L('{expand}', expand, expanded_length),
	L('{expand ({ factor: 3 })}', expand ({ factor: 3 }), expanded_length),
	L('{expand ({ factor: 0.5 })}', expand ({ factor: 0.5 }), expanded_length),
	L('{expand ({ factor: 0 })}', expand ({ factor: 0 }), no_length)
]

// One of each kind of length, for tests in which something else is what varies.
export const some_lengths = lengths.filter(({ name }) => [
	'{30}',
	'{250}',
	'{ratio (0.5)}',
	'{ratio (2)}',
	'{undefined}',
	'{grow}',
	'{fill}',
	'{fill ({ factor: 0 })}',
	'{fill ({ maximum: 50 })}',
	'{fill ({ maximum: ratio (0.5) })}',
	'{expand}',
	'{expand ({ factor: 0 })}'
].includes(name))

export const kinds = [ 'background', 'foreground', 'ascended', 'descended' ]

export const a = kind => `A${kind === 'ascended' ? 'n' : ''} ${kind} relative`

// `x` and `y` are `anchor_x` and `anchor_y`: [ point on the relative, point on the origin ].
export const anchors = [
	{ name: 'with the default anchors', x: undefined, y: undefined },
	{ name: 'anchored by its center to the center of its origin', x: [ 0.5, 0.5 ], y: [ 0.5, 0.5 ] },
	{ name: 'anchored by its right to the left of its origin and by its top to the bottom of its origin', x: [ 1, 0 ], y: [ 0, 1 ] },
	{ name: 'anchored by its left to the right of its origin and by its bottom to the top of its origin', x: [ 0, 1 ], y: [ 1, 0 ] },
	{ name: 'anchored by its left to the center of its origin and by a point within it to a point within its origin', x: [ 0, 0.5 ], y: [ 0.25, 0.75 ] }
]

const default_anchor = [ 0, 0 ]

// Where a relative of the given length should be along an axis, from the start of its origin.
export const expected_position = (anchor = default_anchor, origin, length) => anchor[1] * origin - anchor[0] * length

export const mount = () => act(() => mount_to_body ({}) (({ content }) => content || null))

// Relatives can extend beyond their origin in every direction, so the origin is kept away from the edges of the page.
export const Frame = ({ children }) =>
	<Box padding={{ top: 400, left: 500, bottom: 400, right: 500 }}>{children}</Box>

export const rect = selector => document.querySelector(selector).getBoundingClientRect()

const frame = () => new Promise(resolve => requestAnimationFrame(resolve))

/*
	`ascended` and `descended` relatives are not displayed until the position and size of their origin has been measured,
	and they follow it from frame to frame after that.
	This waits until every element of the given selector is displayed, and none of them has changed for a few frames.
*/
export const settled = async (selector = '.relative') => {
	let previous
	let unchanged = 0
	for (let i = 0; i < 300 && unchanged < 3; ++i) {
		await frame()
		const nodes = [ ...document.querySelectorAll(selector) ]
		const current = nodes.every(node => node.getClientRects().length > 0)
			? nodes.map(node => { const { height, left, top, width } = node.getBoundingClientRect(); return [ height, left, top, width ].join() }).join(';')
			: undefined
		unchanged = current !== undefined && current === previous ? unchanged + 1 : 0
		previous = current
	}
}
