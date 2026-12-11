import * as assert from 'uvu/assert'
import React from 'react'
import { Box, Column, mount_to_body } from '../../src/index.js'
import { act } from '../../test/util.js'

/*
	A box that registers with a `Stack` after its first render, before a box that registered earlier,
	takes the index of that box, which moves up by one.
	When the new box has only `descended` relatives, the `ascended` relatives of the box that moved must still be rendered once, not twice.
*/
export default async () => {
	const { unmount, render } = await act(() =>
		mount_to_body
			({})
			(({ show_first, label }) =>
				<Column>
					{show_first
						? <Box descended={[ <Box class_name='first_relative'>first</Box> ]}>first</Box>
						: null
					}
					<Box ascended={[ <Box class_name='second_relative'>{label}</Box> ]}>second</Box>
				</Column>
			)
	)

	await act(() => render({ show_first: false, label: 'a' }))
	assert.equal(document.querySelectorAll('.second_relative').length, 1, 'one ascended relative before the first box is rendered')

	await act(() => render({ show_first: true, label: 'b' }))
	assert.equal(document.querySelectorAll('.first_relative').length, 1, 'one descended relative of the first box')
	assert.equal(document.querySelectorAll('.second_relative').length, 1, 'one ascended relative of the second box')
	assert.equal(document.querySelector('.second_relative').textContent, 'b', 'the ascended relative is the current one')

	await act(() => render({ show_first: true, label: 'c' }))
	assert.equal(document.querySelectorAll('.second_relative').length, 1, 'still one ascended relative of the second box')

	return unmount
}
