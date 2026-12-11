import * as assert from 'uvu/assert'
import React from 'react'
import { Box, expand, fill, mount_to_element, ratio } from '../../src/index.js'
import { act } from '../../test/util.js'

/*
	A UI mounted to an element is laid out in the element: its root is the child of a row with the height and width of the element's content box.
	Where a length of the element comes from its content, so does the container's, and a root with fill length on that axis has none, as any child of a box whose length comes from its content.
	The element itself is left as it is.
*/
const size = node => {
	const { width, height } = node.getBoundingClientRect()
	return [ Math.round(width), Math.round(height) ]
}

const mount = async (element, ui) => {
	const mounted = await act(() => mount_to_element (element) ({}) (() => ui))
	await act(() => mounted.render())
	return mounted
}

export default async () => {
	const host = document.createElement('div')
	host.style.cssText = 'width: 300px; height: 200px; padding: 10px; margin: 5px;'
	document.body.appendChild(host)
	const host_style = host.getAttribute('style')

	let mounted = await mount(host, <Box class_name='root' width={fill} height={fill}>root</Box>)
	assert.equal(size(host.querySelector('.root')), [ 300, 200 ], 'a root with fill lengths has the size of the element\'s content box')
	assert.equal(host.getAttribute('style'), host_style, 'the element is left as it is')
	assert.equal(host.children.length, 1, 'mounting adds one element to the element')
	await act(mounted.unmount)

	mounted = await mount(host, <Box class_name='root' width={ratio(0.5)} height={ratio(0.25)}>root</Box>)
	assert.equal(size(host.querySelector('.root')), [ 150, 50 ], 'a root with ratio lengths has that ratio of the element\'s content box')
	await act(mounted.unmount)

	mounted = await mount(host, <Box class_name='root' height={expand}><Box height={600} width={20}/></Box>)
	assert.equal(size(host.querySelector('.root'))[1], 200, 'a root with expand height and content taller than the element is as tall as the element\'s content box')
	await act(mounted.unmount)

	mounted = await mount(host, <Box class_name='root'><Box height={600} width={20}/></Box>)
	assert.equal(size(host.querySelector('.root'))[1], 600, 'a root with content height is as tall as its content')
	assert.equal(size(host), [ 320, 220 ], 'and where that is taller than the element, it overflows the element, which is left as it is')
	await act(mounted.unmount)

	const a = await mount(host, <Box class_name='a' width={ratio(0.5)} height={fill}>a</Box>)
	const b = await mount(host, <Box class_name='b' width={fill} height={fill}>b</Box>)
	assert.equal(size(host.querySelector('.a')), [ 150, 200 ], 'each of two mounts in an element is as it would be alone')
	assert.equal(size(host.querySelector('.b')), [ 300, 200 ], 'each of two mounts in an element is as it would be alone')
	await act(a.unmount)
	await act(b.unmount)
	assert.equal(host.children.length, 0, 'unmounting removes what mounting added')

	// An element whose height comes from its content.
	host.style.height = ''
	mounted = await mount(host, <Box class_name='root' width={fill}><Box height={80} width={20}/></Box>)
	assert.equal(size(host.querySelector('.root')), [ 300, 80 ], 'where the element\'s height comes from its content, a root with content height is as tall as its content')
	assert.equal(size(host), [ 320, 100 ], 'and the element is as tall as the root (with its padding)')
	await act(mounted.unmount)

	mounted = await mount(host, <Box class_name='root' width={fill} height={fill}><Box height={80} width={20}/></Box>)
	assert.equal(size(host.querySelector('.root'))[1], 0, 'where the element\'s height comes from its content, a root with fill height has none')
	await act(mounted.unmount)

	// An element whose width comes from its content.
	host.style.width = ''
	host.style.position = 'absolute'
	mounted = await mount(host, <Box class_name='root'><Box height={80} width={120}/></Box>)
	assert.equal(size(host.querySelector('.root')), [ 120, 80 ], 'where the element\'s width comes from its content, a root with content width is as wide as its content')
	assert.equal(size(host), [ 140, 100 ], 'and the element is as wide as the root (with its padding)')
	await act(mounted.unmount)

	host.remove()
	return () => {}
}
