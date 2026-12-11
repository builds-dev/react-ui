import * as assert from 'uvu/assert'
import React from 'react'
import { Box, Column, Row, expand, fill, grow, mount_to_body, ratio } from '../../src/index.js'
import { act } from '../../test/util.js'

/*
	A UI mounted to the body is laid out in the viewport: its root is the child of a row with the viewport's height and width,
	so its lengths mean what they mean anywhere else. What does not fit in the viewport overflows it and scrolls the document. Mounting changes nothing on the page but the one element it adds, and each mount is as it would be alone.
*/
const size = selector => {
	const { width, height } = document.querySelector(selector).getBoundingClientRect()
	return [ Math.round(width), Math.round(height) ]
}
const viewport = () => [ document.documentElement.clientWidth, document.documentElement.clientHeight ]

const mount = async element => {
	const mounted = await act(() => mount_to_body ({}) (() => element))
	await act(() => mounted.render())
	return mounted
}

export default async () => {
	const body_children = document.body.children.length
	const body_style = document.body.getAttribute('style')
	const body_display = getComputedStyle(document.body).display

	let mounted = await mount(<Box class_name='root' width={fill} height={fill}>root</Box>)
	assert.equal(size('.root'), viewport(), 'a root with fill lengths has the size of the viewport')
	assert.equal(document.body.children.length, body_children + 1, 'mounting adds one element to the body')
	assert.equal(getComputedStyle(document.body).display, body_display, 'the style of the body is left as it is, but for its margin and padding')
	assert.equal(getComputedStyle(document.body).marginTop, '0px', 'the body has no margin while a UI is mounted to it')
	await act(mounted.unmount)

	{
		const [ viewport_width, viewport_height ] = viewport()
		const heights = {
			'px': [ 300, () => 300 ],
			'fill': [ fill, () => viewport_height ],
			'content': [ undefined, content => content ],
			'grow': [ grow, content => Math.max(content, viewport_height) ],
			'expand': [ expand, content => Math.min(content, viewport_height) ],
			'ratio': [ ratio(0.5), () => Math.round(viewport_height / 2) ]
		}
		for (const [ name, [ height, expected ] ] of Object.entries(heights)) {
			for (const content of [ 100, viewport_height * 3 ]) {
				mounted = await mount(<Column class_name='root' height={height} width={200}><Box height={content} width={100}/></Column>)
				const description = `a root with ${name} height and content ${content < viewport_height ? 'shorter' : 'taller'} than the viewport`
				assert.equal(size('.root')[1], expected(content), `${description} has the height that length gives a child of a row as tall as the viewport`)
				assert.ok(document.documentElement.scrollHeight >= Math.max(content, expected(content)), `${description}: what does not fit in the viewport scrolls the document`)
				await act(mounted.unmount)
			}
		}

		mounted = await mount(<Row class_name='root' width={expand}><Box height={20} width={viewport_width * 3}/></Row>)
		assert.equal(size('.root')[0], viewport_width, 'a root with expand width and content wider than the viewport is as wide as the viewport')
		assert.ok(document.documentElement.scrollWidth >= viewport_width * 3, 'and what does not fit scrolls the document')
		await act(mounted.unmount)
	}

	mounted = await mount(<Box class_name='root' width={ratio(0.5)} height={ratio(0.5)}>root</Box>)
	assert.equal(size('.root'), viewport().map(x => Math.round(x / 2)), 'a root with ratio lengths has that ratio of the viewport')
	await act(mounted.unmount)

	const a = await mount(<Box class_name='a' width={fill} height={fill}>a</Box>)
	const b = await mount(<Box class_name='b' width={fill} height={fill}>b</Box>)
	assert.equal(size('.a'), viewport(), 'each of two mounts has the viewport, as it would alone (one after the other in the page)')
	assert.equal(size('.b'), viewport(), 'each of two mounts has the viewport, as it would alone (one after the other in the page)')
	await act(b.unmount)
	assert.equal(size('.a'), viewport(), 'unmounting one does not change the other')
	await act(a.unmount)

	assert.equal(document.body.children.length, body_children, 'unmounting removes what mounting added')
	assert.equal(document.body.getAttribute('style'), body_style)
	assert.equal(document.querySelector('style[data-react-ui-body]'), null, 'and the rule for the body\'s margin, once no UI is mounted to it')

	return () => {}
}
