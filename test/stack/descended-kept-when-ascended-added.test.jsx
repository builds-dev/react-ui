import * as assert from 'uvu/assert'
import React from 'react'
import { Box, Column, mount_to_body } from '../../src/index.js'
import { act } from '../../test/util.js'

/*
	A box that has `descended` relatives keeps them when it is later given `ascended` relatives, and the other way around.
	The relatives are constants here, so only the one that changes is a new value.
*/
const descended = [ <Box class_name='descended_relative'>descended</Box> ]
const ascended = [ <Box class_name='ascended_relative'>ascended</Box> ]

export default async () => {
	const { unmount, render } = await act(() =>
		mount_to_body
			({})
			(({ has_ascended, has_descended }) =>
				<Column>
					<Box
						ascended={has_ascended ? ascended : undefined}
						descended={has_descended ? descended : undefined}
					>
						origin
					</Box>
				</Column>
			)
	)

	const count = selector => document.querySelectorAll(selector).length

	await act(() => render({ has_ascended: false, has_descended: false }))
	await act(() => render({ has_ascended: false, has_descended: false }))
	await act(() => render({ has_ascended: false, has_descended: true }))
	assert.equal(count('.descended_relative'), 1, 'the descended relative is rendered')
	await act(() => render({ has_ascended: true, has_descended: true }))
	assert.equal(count('.ascended_relative'), 1, 'the ascended relative is rendered')
	assert.equal(count('.descended_relative'), 1, 'the descended relative is still rendered after ascended relatives are added')

	await act(() => render({ has_ascended: true, has_descended: false }))
	await act(() => render({ has_ascended: true, has_descended: false }))
	assert.equal(count('.descended_relative'), 0, 'the descended relative is removed')
	await act(() => render({ has_ascended: false, has_descended: false }))
	assert.equal(count('.ascended_relative'), 0, 'the ascended relative is removed')

	await act(() => render({ has_ascended: false, has_descended: true }))
	await act(() => render({ has_ascended: true, has_descended: true }))
	assert.equal(count('.ascended_relative'), 1, 'the ascended relative is rendered again')
	assert.equal(count('.descended_relative'), 1, 'the descended relative is rendered again')

	return unmount
}
