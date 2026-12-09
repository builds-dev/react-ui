import React from 'react'
import { align, Box, Column, Row, fill, grow, mount_to_body, overflow, ratio } from '../../src/index.js'
import { act } from '../util.js'
import { assert_lengths } from '../expand.js'
import { settled, some_lengths } from '../relatives/model.jsx'

/*
	What a box does with content that does not fit (`overflow`) changes no length and no position.
	A box that clips or scrolls is the same size, in the same place, with children of the same sizes in the same places,
	and leaves its parent the same size, as the same box with visible overflow:
	wherever it is, whatever its height and width are, and whether or not its content fits.
	That includes a box that scrolls, because a scrollbar takes no space (see `Scrollbar.jsx`).

	This is also what shows that the wrapper of a box that clips or scrolls (see `overflow_wrapper`) changes nothing about the box.
*/

// Each of these puts the subject somewhere that gives its lengths a different meaning or a different implementation.
const contexts = {
	'a child of a column': subject => <Column height={300} width={200}>{subject}<Box height={20} width={20}></Box></Column>,
	'a child of a row': subject => <Row height={200} width={300}>{subject}<Box height={20} width={20}></Box></Row>,
	'a child of a column that centers': subject => <Column height={300} width={200} layout_x={align.center} layout_y={align.center}>{subject}<Box height={20} width={20}></Box></Column>,
	'a child of a content size column': subject => <Column>{subject}<Box height={20} width={150}></Box></Column>,
	'a child of a content size row': subject => <Row>{subject}<Box height={150} width={20}></Box></Row>,
	'a child of a grow height row': subject => <Column height={300}><Row height={grow} width={300}>{subject}<Box height={150} width={20}></Box></Row></Column>,
	'a foreground relative of a box with padding': subject =>
		<Box height={100} width={200} padding={{ top: 10, left: 10, bottom: 10, right: 10 }} foreground={[ React.cloneElement(subject, { key: 'subject', anchor_x: [ 0.5, 0.5 ], anchor_y: [ 0, 1 ] }) ]}></Box>,
	'an ascended relative': subject =>
		<Box height={100} width={200} ascended={[ React.cloneElement(subject, { key: 'subject', anchor_x: [ 0.5, 0.5 ], anchor_y: [ 0, 1 ] }) ]}></Box>
}

const contents = [
	{ name: 'content that fits in most cases', height: 40, width: 60 },
	{ name: 'content that does not fit in most cases', height: 400, width: 500 }
]

const all_cases = some_lengths.flatMap(height => some_lengths.flatMap(width => contents.map(content => ({ height, width, content }))))

// A fraction of the cases is enough for the policies that differ from `clip` and `scroll` only in which axis they apply to.
const some_cases = all_cases.filter((_, index) => index % 7 === 0)

const policies = [
	{ name: 'overflow.clip', overflow: overflow.clip, cases: all_cases },
	{ name: 'overflow.scroll ()', overflow: overflow.scroll(), cases: all_cases },
	{ name: 'overflow.clip_x', overflow: overflow.clip_x, cases: some_cases },
	{ name: 'overflow.clip_y', overflow: overflow.clip_y, cases: some_cases },
	{ name: 'overflow.scroll_x ()', overflow: overflow.scroll_x(), cases: some_cases },
	{ name: 'overflow.scroll_y ()', overflow: overflow.scroll_y(), cases: some_cases }
]

const Subject = ({ c, name, overflow, ...props }) =>
	<Column class_name={`relative ${name}`} height={c.height.length} width={c.width.length} overflow={overflow} {...props}>
		<Box class_name={`${name}_a`} height={c.content.height} width={c.content.width}></Box>
		<Box class_name={`${name}_b`} height={fill} width={fill}></Box>
		<Box class_name={`${name}_c`} height={ratio(0.5)} width={ratio(0.5)}></Box>
	</Column>

export default async () => {
	const { unmount, render } = await act(() => mount_to_body ({}) (({ content }) => content || null))

	// [ height, width, left, top ] of the subject, its parent, and its three children, from the cell that the case is in
	const measure = name => {
		const cell = document.querySelector(`.cell_${name}`).getBoundingClientRect()
		return [ `.${name}`, `.cell_${name} > *`, `.${name}_a`, `.${name}_b`, `.${name}_c` ].flatMap(selector => {
			const { height, left, top, width } = document.querySelector(selector).getBoundingClientRect()
			return [ height, width, left - cell.left, top - cell.top ]
		})
	}

	for (const policy of policies) {
		for (const [ context_name, context ] of Object.entries(contexts)) {
			await act(() => render({
				content:
					<Box padding={{ top: 300, left: 300 }}>
						{policy.cases.map((c, index) =>
							<Row key={index}>
								{[ [ `visible${index}`, undefined ], [ `subject${index}`, policy.overflow ] ].map(([ name, overflow ]) =>
									<Box key={name} class_name={`cell_${name}`} height={700} width={900}>
										{context(<Subject c={c} name={name} overflow={overflow}/>)}
									</Box>
								)}
							</Row>
						)}
					</Box>
			}))
			await settled()
			policy.cases.forEach((c, index) => {
				assert_lengths(
					measure(`subject${index}`),
					measure(`visible${index}`),
					`A box with overflow={${policy.name}}, height=${c.height.name} and width=${c.width.name}, with ${c.content.name}, as ${context_name}, is the same as with visible overflow. [ height, width, left, top ] of the box, its parent, its content, its child with fill lengths, and its child with ratio lengths:`
				)
			})
			await act(() => render({}))
		}
	}

	return unmount
}
