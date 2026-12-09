import React, { useState } from 'react'
import { align, Box, Column, Row, fill, mount_to_body, overflow } from '../src/index.js'
import { override_platform_scrollbar_thickness, platform_scrollbar_thickness } from '../src/Scrollbar.jsx'

/*
	A page for looking at boxes that scroll and clip, their scrollbars, and their relatives.

		npm run debug test/overflow.x.jsx

	Edit this file and save, and the page reloads.

	Where the platform's scrollbar is displayed over the content, it is used as it is, so there is nothing of ours to see.
	The checkbox treats the platform's scrollbar as one that takes space, which is where ours is rendered in its place.
*/

const lines = 'repeating-linear-gradient(to bottom, #e8eef7 0 19px, #9db4d6 19px 20px)'
const grid = 'repeating-linear-gradient(to right, transparent 0 39px, #c9a44a 39px 40px), repeating-linear-gradient(to bottom, #f4ecd8 0 19px, #c9a44a 19px 20px)'
const outline = { outline: '1px solid #888888' }

const Badge = ({ children, ...props }) =>
	<Box padding={{ top: 3, left: 8, bottom: 3, right: 8 }} style={{ background: '#dd3333', color: 'white' }} {...props}>{children}</Box>

const Example = ({ children, title }) =>
	<Column layout_y={align.start({ gap: 6 })}>
		<Box>{title}</Box>
		{children}
	</Column>

const App = () => {
	const [ is_replaced, set_is_replaced ] = useState(false)
	const natural_thickness = (override_platform_scrollbar_thickness(undefined), platform_scrollbar_thickness())
	override_platform_scrollbar_thickness(is_replaced ? 15 : undefined)

	return (
		<Column padding={{ top: 30, left: 30, bottom: 30, right: 30 }} layout_y={align.start({ gap: 24 })} style={{ fontFamily: 'sans-serif', fontSize: '13px' }}>
			<Box>
				<label>
					<input type='checkbox' checked={is_replaced} onChange={event => set_is_replaced(event.target.checked)}/>
					{' '}Treat the platform's scrollbar as one that takes space.{' '}
					{natural_thickness > 0
						? `In this browser it does (${natural_thickness}px), so ours is used either way.`
						: 'In this browser it does not, so the platform\'s is used unless this is checked.'
					}
				</label>
			</Box>

			{/* `key` renders the examples anew when the checkbox changes, because which scrollbar is used is decided when a box is rendered. */}
			<Row key={String(is_replaced)} layout_x={align.start({ gap: 30 })}>
				<Example title='scrolls on y'>
					<Box height={160} width={200} overflow={overflow.scroll_y()} style={outline}>
						<Box height={600} width={fill} style={{ background: lines }}></Box>
					</Box>
				</Example>

				<Example title='scrolls on both, with relatives'>
					<Box
						height={160}
						width={240}
						overflow={overflow.scroll()}
						style={outline}
						background={[ <Box key='behind' height={fill} width={fill} style={{ background: '#fff7e0' }}></Box> ]}
						foreground={[
							<Badge key='inside' anchor_x={[ 1, 1 ]} anchor_y={[ 0, 0 ]}>stays</Badge>,
							<Badge key='below' anchor_x={[ 0, 0 ]} anchor_y={[ 0, 1 ]}>below, not clipped</Badge>
						]}
					>
						<Box height={500} width={700} style={{ background: grid, opacity: 0.6 }}></Box>
					</Box>
				</Example>

				<Example title='content fits: no bar, no space kept for one'>
					<Box height={160} width={200} overflow={overflow.scroll()} style={outline}>
						<Box height={fill} width={fill} style={{ background: '#e8f3e8' }}></Box>
					</Box>
				</Example>

				<Example title='clips, with a relative to its right'>
					<Box
						height={160}
						width={120}
						overflow={overflow.clip}
						style={outline}
						foreground={[ <Badge key='beside' anchor_x={[ 0, 1 ]} anchor_y={[ 0.5, 0.5 ]}>beside</Badge> ]}
					>
						<Box height={400} width={300} style={{ background: lines }}></Box>
					</Box>
				</Example>
			</Row>
		</Column>
	)
}

export default async () => {
	// This page is changed by hand rather than by a test, so its updates are not made within `act`.
	globalThis.IS_REACT_ACT_ENVIRONMENT = false
	const { unmount, render } = mount_to_body ({}) (App)
	render({})
	return unmount
}
