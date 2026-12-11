import * as assert from 'uvu/assert'
import React, { useEffect, useRef } from 'react'
import { Box, Column, fill, mount_to_body, mount_to_element } from '../../src/index.js'
import { act } from '../../test/util.js'

/*
	A UI can be mounted within an element of another UI, and is laid out in it as in any element: one mount within another is as each would be alone.
*/
const size = node => {
	const { width, height } = node.getBoundingClientRect()
	return [ Math.round(width), Math.round(height) ]
}

const Inner = () => <Box class_name='inner_root' width={fill} height={fill} ascended={[ <Box class_name='inner_ascended'>inner ascended</Box> ]}>inner</Box>

// Mounts `Inner` within its own element, for as long as it is mounted.
const Host = () => {
	const ref = useRef()
	useEffect(() => {
		const mounted = mount_to_element (ref.current) ({}) (Inner)
		mounted.render()
		return () => queueMicrotask(mounted.unmount)
	}, [])
	return <Box class_name='host' ref={ref} width={240} height={120}/>
}

export default async () => {
	const outer = await act(() => mount_to_body ({}) (() =>
		<Column class_name='outer_root' width={fill} height={fill} ascended={[ <Box class_name='outer_ascended'>outer ascended</Box> ]}>
			<Host/>
		</Column>
	))
	await act(() => outer.render())
	await act(() => new Promise(resolve => setTimeout(resolve, 50)))

	const host = document.querySelector('.host')
	const inner_root = document.querySelector('.inner_root')
	assert.ok(inner_root, 'the inner UI is rendered')
	assert.ok(host.contains(inner_root), 'the inner UI is within the element it was mounted in')
	assert.equal(size(inner_root), [ 240, 120 ], 'the root of the inner UI has the size of the element it was mounted in')
	assert.equal(size(document.querySelector('.outer_root')), [ document.documentElement.clientWidth, document.documentElement.clientHeight ], 'the outer UI is as it would be alone')
	assert.ok(document.querySelector('.inner_ascended') && host.contains(document.querySelector('.inner_ascended')), 'the inner UI has a stack of its own, within the element it was mounted in')
	assert.ok(document.querySelector('.outer_ascended') && !host.contains(document.querySelector('.outer_ascended')), 'the outer UI\'s stack is its own')

	await act(outer.unmount)
	await act(() => new Promise(resolve => setTimeout(resolve, 0)))
	assert.equal(document.querySelector('.inner_root'), null, 'the inner UI is unmounted with the element it was mounted in')
	return () => {}
}
