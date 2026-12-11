import * as assert from 'uvu/assert'
import React, { createRef } from 'react'
import { Box, Column, expand, mount_to_body } from '../../src/index.js'
import { act } from '../../test/util.js'

/*
	A ref given to a box refers to the box's element: after it is rendered, after it is rendered again, after its element is replaced (here by changing `tag`),
	when it is within a wrapper (a box with `height={expand}` in a column), and is null after it is unmounted.
	A callback ref is given the element, and null when the element is detached.
*/
export default async () => {
	const object_ref = createRef()
	const expand_ref = createRef()
	const calls = []
	const callback_ref = node => calls.push(node)
	const last_call = () => calls[calls.length - 1]

	const { unmount, render } = await act(() =>
		mount_to_body
			({})
			(({ tag, label, show }) =>
				<Column height={200}>
					{show
						? <Box class_name='with_object_ref' ref={object_ref} tag={tag}>{label}</Box>
						: null
					}
					{show
						? <Box class_name='with_callback_ref' ref={callback_ref} tag={tag}>{label}</Box>
						: null
					}
					{show
						? <Box class_name='expand_with_object_ref' ref={expand_ref} height={expand}>{label}</Box>
						: null
					}
				</Column>
			)
	)

	await act(() => render({ tag: 'div', label: 'a', show: true }))
	assert.is(object_ref.current, document.querySelector('.with_object_ref'), 'an object ref refers to the element')
	assert.is(last_call(), document.querySelector('.with_callback_ref'), 'a callback ref is given the element')
	assert.is(expand_ref.current, document.querySelector('.expand_with_object_ref'), 'the ref of a wrapped box refers to the box, not its wrapper')

	const first = document.querySelector('.with_object_ref')
	await act(() => render({ tag: 'div', label: 'b', show: true }))
	assert.is(document.querySelector('.with_object_ref'), first, 'the element is kept')
	assert.is(object_ref.current, first, 'an object ref still refers to the element after another render')
	assert.is(last_call(), document.querySelector('.with_callback_ref'), 'a callback ref was last given the element after another render')

	await act(() => render({ tag: 'section', label: 'b', show: true }))
	const section = document.querySelector('.with_object_ref')
	assert.is(section.tagName, 'SECTION')
	assert.is(object_ref.current, section, 'an object ref refers to the new element after the element is replaced')
	assert.is(last_call(), document.querySelector('.with_callback_ref'), 'a callback ref was last given the new element')
	assert.ok(calls.includes(null), 'a callback ref is given null when the element it was given is detached')

	const count = calls.length
	await act(() => render({ tag: 'section', label: 'b', show: false }))
	assert.is(object_ref.current, null, 'an object ref is null after the box is unmounted')
	assert.is(expand_ref.current, null, 'the ref of a wrapped box is null after it is unmounted')
	assert.is(last_call(), null, 'a callback ref is given null when the box is unmounted')
	assert.ok(calls.length > count)

	return unmount
}
