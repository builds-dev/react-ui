import React from 'react'
import { align, Box, Row, content, grow, mount_to_body } from '../../src/index.js'
import { act } from '../../test/util.js'
import { E, assert_lengths, compute_expected_lengths, painted, to_length } from '../../test/expand.js'

const colors = [ 'lightblue', 'lightgreen', 'orange', 'pink', 'khaki' ]

const App = ({ children = [], gap = 0, parent_width = 300 }) =>
	<Box width={4000}>
		<Row class_name='parent' height={50} width={parent_width} layout_x={align.start ({ gap })} style={{ background: '#cccccc' }}>
			{children.map((child, index) =>
				<Row key={child.key ?? index} class_name={`child${index}`} width={to_length(child)} style={{ background: colors[index % colors.length] }}>
					{child.content === undefined ? null : <Box height={20} width={child.content}></Box>}
				</Row>
			)}
		</Row>
	</Box>

const widths = children => children.map((_, index) => document.querySelector(`.child${index}`).getBoundingClientRect().width)

const px = length => ({ type: 'px', length })
const fill_child = factor => ({ type: 'fill', factor })
const grow_child = (factor, content) => ({ type: 'grow', factor, content })
const content_child = content => ({ type: 'content', content })

const cases = {
	'An only child is the width of its content when there is enough width.': [ [ E(1, 100) ], 300 ],
	'An only child is the width of its parent when its content is wider.': [ [ E(1, 400) ], 300 ],
	'A child has the width remaining after px and content width siblings when its content is wider.': [ [ E(1, 400), px(50), content_child(30) ], 300 ],
	'A child is the width of its content and grow and fill width siblings share the remaining width when there is enough width.': [ [ E(1, 100), grow_child(1, 50), fill_child(2) ], 300 ],
	'A child leaves no width for a fill width sibling when its content is wider than its parent.': [ [ E(1, 400), fill_child(1) ], 300 ],
	'Siblings are each the width of their content when there is enough width.': [ [ E(1, 150), E(1, 30), E(1, 100) ], 300 ],
	'Siblings with content wider than their portion have equal width.': [ [ E(1, 400), E(1, 1000) ], 300 ],
	'Siblings with content narrower than their portion are the width of their content, and the others share the remaining width.': [ [ E(1, 400), E(1, 20), E(1, 1000), E(1, 50), E(1, 130) ], 400 ],
	'Siblings share the width remaining after px width siblings.': [ [ E(1, 400), px(60), E(1, 40), px(10), E(1, 500) ], 300 ],
	'Siblings have their widths before fill and grow width siblings.': [ [ E(1, 300), fill_child(1), E(1, 300), grow_child(1, 20) ], 300 ],
	'Siblings have no width when their siblings leave none.': [ [ E(1, 100), px(400), E(1, 50) ], 300 ],
	'Siblings share width in proportion to factor.': [ [ E(1, 1000), E(2, 1000) ], 300 ],
	'Siblings share the width remaining after a px width sibling in proportion to factor.': [ [ px(60), E(1, 1000), E(2, 1000) ], 300 ],
	'Three siblings share width in proportion to factor.': [ [ E(1, 1000), E(3, 1000), E(3, 1000) ], 280 ],
	'A sibling with content narrower than its portion is the width of its content, and the others share the remaining width in proportion to factor.': [ [ E(1, 1000), E(1, 30), E(2, 1000) ], 300 ],
	'Siblings of several factors and content widths, with other siblings.': [ [ E(2, 500), content_child(50), E(5, 80), E(0.5, 300), fill_child(1), E(3, 90) ], 400 ],
	'Factors less than 1 share width in proportion to factor.': [ [ E(0.1, 1000), E(0.3, 1000), px(20) ], 300 ],
	'An only child with a factor less than 1 is the width of its content when there is enough width.': [ [ E(0.25, 200) ], 300 ],
	'Children with factors less than 1 are the width of their content when there is enough width, and leave the remaining width to a fill width sibling.': [ [ E(0.25, 200), E(0.1, 60), fill_child(1) ], 300 ],
	'A child with a factor of 0 has no width.': [ [ E(0, 100), E(1, 400), E(0, 20) ], 300 ],
	'Siblings share the width remaining after gaps.': [ [ E(1, 300), E(1, 20), px(30), E(2, 700) ], 300, 10 ]
}

export default async () => {
	const { unmount, render } = await act(() => mount_to_body ({}) (App))

	const check = async (description, props, expected = compute_expected_lengths(props.children, props.parent_width, props.gap)) => {
		await act(() => render(props))
		await painted()
		assert_lengths(widths(props.children), expected, description)
	}

	for (const [ description, [ children, parent_width, gap = 0 ] ] of Object.entries(cases)) {
		await check(description, { children, gap, parent_width })
	}

	for (const parent_width of [ content, grow ]) {
		await check(
			`Children of a ${parent_width === grow ? 'grow' : 'content'} width row are the width of their content.`,
			{ children: [ E(1, 400), E(2, 20), E(0.25, 700), px(30) ], parent_width },
			[ 400, 20, 700, 30 ]
		)
	}

	await check(
		'A child with a factor of 0 has no width in a content width row.',
		{ children: [ E(0, 100), E(1, 60) ], parent_width: content },
		[ 0, 60 ]
	)

	return unmount
}
