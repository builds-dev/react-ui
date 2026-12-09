/*
	Whether two values given to a layout box mean the same thing, as far as anything computed from them is concerned.
	Values are usually written inline (`fill ({ factor: 2 })`, `overflow.scroll_y ()`, `align.start ({ gap: 4 })`, `style={{ ... }}`),
	so they are new objects on every render even when they are equal, and comparing identity would recompute everything every time.
	Each compares exactly the parts of a value that are read by what is computed from it.
*/

// Lengths, after `format_length`. Styles are computed from `type`, and from `value` for `px` and `ratio`, `value.factor` otherwise, and `value.maximum` for `fill`.
export const same_length = (a, b) => {
	if (a === b) {
		return true
	}
	if (!a || !b || a.type !== b.type) {
		return false
	}
	const x = a.value
	const y = b.value
	if (x === y) {
		return true
	}
	if (!x || !y || typeof x !== 'object' || typeof y !== 'object') {
		return false
	}
	return a.type === 'fill'
		? x.factor === y.factor && same_length(x.maximum, y.maximum)
		: (a.type === 'grow' || a.type === 'expand') && x.factor === y.factor
}

// Layouts (`align.*`), of which styles are computed from `flex` and `gap`.
export const same_layout = (a, b) =>
	a === b || (!!a && !!b && a.flex === b.flex && a.gap === b.gap)

// Anchors, `[ point on the relative, point on the origin ]`.
export const same_anchor = (a, b) =>
	a === b || (!!a && !!b && a[0] === b[0] && a[1] === b[1])

// Objects whose own properties are copied into a style (`overflow`, `style`).
export const same_properties = (a, b) => {
	if (a === b) {
		return true
	}
	if (!a || !b || typeof a !== 'object' || typeof b !== 'object') {
		return false
	}
	let count = 0
	for (const key in a) {
		if (Object.prototype.hasOwnProperty.call(a, key)) {
			if (!Object.prototype.hasOwnProperty.call(b, key) || a[key] !== b[key]) {
				return false
			}
			++count
		}
	}
	for (const key in b) {
		if (Object.prototype.hasOwnProperty.call(b, key)) {
			--count
		}
	}
	return count === 0
}
