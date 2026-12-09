import * as assert from 'uvu/assert'
import React from 'react'
import { Box, Row, fill, mount_to_body, mount_to_element } from '../../src/index.js'
import { act } from '../../test/util.js'

/*
	A UI can be mounted in a shadow root, and in the viewport of another document (an iframe's), and the library's style sheet applies there as in the document it was evaluated in.
*/
const size = node => {
	const { width, height } = node.getBoundingClientRect()
	return [ Math.round(width), Math.round(height) ]
}

export default async () => {
	// A shadow root.
	const shadow_host = document.createElement('div')
	document.body.appendChild(shadow_host)
	const shadow = shadow_host.attachShadow({ mode: 'open' })
	const container = document.createElement('div')
	container.style.cssText = 'width: 200px; height: 100px;'
	shadow.appendChild(container)
	const in_shadow = await act(() => mount_to_element (container) ({}) (() => <Row class_name='root' width={fill} height={fill}><Box width={fill}>a</Box><Box width={fill}>b</Box></Row>))
	await act(() => in_shadow.render())
	const shadow_root = shadow.querySelector('.root')
	assert.equal(getComputedStyle(shadow_root).display, 'flex', 'the library\'s classes apply in a shadow root')
	assert.equal(getComputedStyle(shadow_root).flexDirection, 'row')
	assert.equal(size(shadow_root), [ 200, 100 ], 'a root with fill lengths has the size of its container in a shadow root')
	await act(in_shadow.unmount)
	shadow_host.remove()

	// The viewport of an iframe.
	const frame = document.createElement('iframe')
	frame.style.cssText = 'width: 400px; height: 300px; border: 0;'
	document.body.appendChild(frame)
	await new Promise(resolve => frame.contentDocument.readyState === 'complete' ? resolve() : frame.addEventListener('load', resolve, { once: true }))
	const frame_document = frame.contentDocument
	const in_frame = await act(() => mount_to_body ({ document: frame_document }) (() => <Box class_name='root' width={fill} height={fill}>in a frame</Box>))
	await act(() => in_frame.render())
	const frame_root = frame_document.querySelector('.root')
	assert.ok(frame_root, 'the UI is rendered in the iframe\'s document')
	assert.equal(frame_root.ownerDocument, frame_document)
	assert.equal(getComputedStyle(frame_root).display, 'flex', 'the library\'s classes apply in the iframe\'s document')
	// (The iframe's document is in quirks mode, in which Firefox's `documentElement.clientHeight` is the height of the document's content rather than of the viewport.)
	assert.equal(size(frame_root), [ frame.contentWindow.innerWidth, frame.contentWindow.innerHeight ], 'a root with fill lengths has the size of the iframe\'s viewport')
	await act(in_frame.unmount)
	assert.equal(frame_document.body.children.length, 0, 'unmounting removes what mounting added')
	frame.remove()

	return () => {}
}
