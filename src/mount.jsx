import React from 'react'
import * as ReactDOM from 'react-dom/client'
import { define_class, install_style_sheet } from './style_sheet.js'
import { inject_style } from './util/inject_style.js'
import { Ui_Context } from './Ui_Context.jsx'

/*
	A UI is mounted in a container: an element, or the viewport. Its root is laid out as the child of a row whose height and width are those of the container,
	or those of the UI if it is larger: the container grows to fit what is in it, as a page does (see `Ui_Context`).
	Mounting adds one element to the page, which holds the container, and changes nothing else,
	so that any number of UIs can be mounted, in the same container or one within another, and each is as it would be alone.

	`mount_to_element (element) (options) (App)`: the container is the element's content box. The element mounting adds is its last child.
		Where a length of the element comes from its content, the container has no length on that axis but what the UI gives it,
		and a root whose length on that axis is `fill` has no length, as for any child of a box whose length comes from its content.
	`mount_to_body (options) (App)`: the container is the viewport (of `options.document`, by default the document the library is evaluated in).
		The element mounting adds is the last child of the body, in the body's flow, as the content of a page is, so that the document scrolls as any page does
		where the container is taller or wider than the viewport, and prints as any page does. While a UI is mounted to it, the body has no margin or padding,
		by a rule of its own that the application's style can override (the body is otherwise left as it is).
		Its height is at least that of the viewport with the browser's interface shown (`svh`): on a phone, `vh` is the height with the address bar hidden,
		which a page that does not scroll never hides, so its bottom would be off the screen.

	Each returns `{ render, unmount }`: `render (props)` renders `App` with `props`, and `unmount ()` unmounts it and removes the element mounting added.
	The document or shadow root the container is in has a copy of the library's style sheet from before the first render.

	The element added (the frame) is at least as large as the container, and grows to fit what is in it. It is a flex row whose only item, the root element, is stretched to its height:
	the height of a stretched item is definite, so that a root whose height is `fill` or a ratio has the height of the container.
	(The frame's own height is not definite where it comes from what is in it, which is why the root element is not the frame itself.)
*/

const container_css = `
	display: flex;
	flex-direction: row;
	flex-wrap: nowrap;
	align-items: flex-start;
	justify-content: flex-start;
`

const frame_css = `
	${container_css}
	box-sizing: border-box;
	width: 100%;
	min-height: 100%;
`

const mount_frame = define_class('mount_frame', frame_css)

// `100vh` is for browsers without `svh` (before 2022).
const viewport_mount_frame = define_class('viewport_mount_frame', `
	${frame_css}
	min-height: 100vh;
	min-height: 100svh;
`)

// The rule that takes the body's margin and padding away, in each document, while a UI is mounted to its body: how many are, and the rule's `style` element.
const body_rules = new WeakMap()

const use_body_rule = document => {
	let entry = body_rules.get(document)
	if (!entry) {
		const element = document.createElement('style')
		element.setAttribute('data-react-ui-body', '')
		element.textContent = 'body { margin: 0; padding: 0; }'
		// First in the head, so that the application's own style for the body, which comes later, prevails.
		document.head.prepend(element)
		entry = { count: 0, element }
		body_rules.set(document, entry)
	}
	++entry.count
	return () => {
		if (--entry.count === 0) {
			entry.element.remove()
			body_rules.delete(document)
		}
	}
}

const root_element = define_class('root_element', `
	${container_css}
	flex: 1 1 100%;
	align-self: stretch;
`)

const create_mount = (createRoot, frame_class_name, use_container = () => () => {}) => container => options => App => {
	const root_node = container.getRootNode()
	install_style_sheet(root_node.nodeType === Node.DOCUMENT_NODE || root_node.nodeType === Node.DOCUMENT_FRAGMENT_NODE ? root_node : container.ownerDocument)
	const frame = container.ownerDocument.createElement('div')
	frame.className = frame_class_name
	const root_element_node = container.ownerDocument.createElement('div')
	root_element_node.className = root_element
	frame.appendChild(root_element_node)
	const root = createRoot(root_element_node)
	const release_container = use_container(container)
	container.append(frame)
	return {
		render: props => root.render(<Ui_Context><App {...props}/></Ui_Context>),
		unmount: () => {
			root.unmount()
			frame.remove()
			release_container()
		}
	}
}

export const create_mount_to_element = ({ createRoot }) =>
	element => create_mount(createRoot, mount_frame)(element)

export const create_mount_to_body = ({ createRoot }) =>
	(options = {}) => create_mount(createRoot, viewport_mount_frame, body => use_body_rule(body.ownerDocument))((options.document || document).body)(options)

export const mount_to_element = create_mount_to_element({ createRoot: ReactDOM.createRoot })

export const mount_to_body = create_mount_to_body({ createRoot: ReactDOM.createRoot })

/*
	`body` and `body_root_element` are the classes, and `inject_body_style` the style of the body, of an earlier way of mounting to the body,
	in which the body was the frame. Mounting no longer uses them.
*/
const body_css = `
	${container_css}
	min-height: 100vh;
	margin: 0;
	padding: 0;
`

const body_root_element_css = `
	${container_css}
	flex: 1 1 100%;
	align-self: stretch;
`

export const inject_body_style = () => inject_style(`body { ${body_css} }`)

export const body = define_class('body', body_css)
export const body_root_element = define_class('body_root_element', body_root_element_css)
