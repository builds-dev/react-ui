import React, { memo, useState } from 'react'
import {
	Box,
	Column,
	Row,
	align,
	content,
	edges,
	expand,
	fill,
	grow,
	overflow,
	ratio
} from '../src/index.js'

/*
	Benchmark scenarios. Each is a component taking `{ tick, set_leaf }`:
	- `tick` changes on every re-render of the root, and nothing in the tree depends on it,
		so a re-render produces equal props, written the way application code writes them (inline lengths, inline `overflow.scroll_y ()`).
	- `set_leaf` receives a function that changes one leaf deep in the tree.

	`memo_*` scenarios wrap subtrees in `React.memo` components whose props do not change,
	which measures how much of the tree re-renders when only the root does.
*/

const colors = [ '#d9c4b1', '#a9c9d9', '#c4b9d9', '#d9b1c0', '#b9d9b1' ]

const Leaf = ({ register }) => {
	const [ wide, set_wide ] = useState(false)
	register && register(() => set_wide(x => !x))
	return (
		<Box class_name='leaf' width={wide ? 120 : 80} height={20} style={{ background: 'tomato' }}>
			leaf
		</Box>
	)
}

const Badge = ({ i }) =>
	<Box anchor_x={[ 1, 1 ]} anchor_y={[ 0, 0 ]} padding={edges.xy (4) (2)} style={{ background: 'gold' }}>
		{i}
	</Box>

const Cell = ({ r, c, register }) => {
	const kind = (r * 7 + c) % 6
	const relatives = c % 5 === 0
	return (
		<Box
			width={kind === 0 ? fill ({ factor: 2 }) : kind === 1 ? ratio (0.1) : kind === 2 ? 60 : fill}
			height={kind === 3 ? grow : fill}
			padding={edges (4)}
			layout_x={align.center}
			layout_y={align.center}
			style={{ background: colors[(r + c) % colors.length] }}
			foreground={relatives ? [ <Badge i={c}/> ] : undefined}
			background={relatives ? [ <Box width={fill} height={fill} style={{ outline: '1px solid #0002' }}/> ] : undefined}
		>
			{kind === 4
				?
					<Column layout_y={align.start ({ gap: 2 })}>
						<Box>r{r}</Box>
						<Box>c{c}</Box>
					</Column>
				: r === 3 && c === 3
					? <Leaf register={register}/>
					: `${r}:${c}`
			}
		</Box>
	)
}

const Dashboard_row = ({ r, columns, register }) =>
	<Row
		width={fill}
		height={r % 3 === 0 ? 40 : grow}
		layout_x={align.start ({ gap: 4 })}
		layout_y={align.center}
		padding={edges.x (8)}
	>
		{Array.from({ length: columns }, (_, c) => <Cell key={c} r={r} c={c} register={register}/>)}
	</Row>

const Memo_dashboard_row = memo(Dashboard_row)

const dashboard = (Row_component, rows, columns) => ({ set_leaf }) =>
	<Column
		width={fill}
		height={fill}
		overflow={overflow.scroll_y ()}
		layout_y={align.start ({ gap: 4 })}
		padding={edges (8)}
	>
		{Array.from({ length: rows }, (_, r) => <Row_component key={r} r={r} columns={columns} register={r === 3 ? set_leaf : undefined}/>)}
	</Column>

const Deep = ({ depth, register }) =>
	depth === 0
		? <Leaf register={register}/>
		: (
			<Box padding={edges (1)} width={depth % 2 ? grow : content} height={content}>
				<Deep depth={depth - 1} register={register}/>
			</Box>
		)

const Memo_deep_child = memo(Deep)

const deep = (Child, depth) => ({ set_leaf }) =>
	<Box padding={edges (1)}>
		<Child depth={depth} register={set_leaf}/>
	</Box>

const List_item = ({ i, register }) =>
	<Row width={fill} height={24} layout_y={align.center} layout_x={align.start ({ gap: 8 })} padding={edges.x (6)}>
		<Box width={32}>{i}</Box>
		<Box width={fill} overflow={overflow.clip}>item {i}</Box>
		<Box width={content}>{i % 2 ? 'odd' : 'even'}</Box>
		{i === 50 ? <Leaf register={register}/> : null}
	</Row>

const Memo_list_item = memo(List_item)

const list = (Item, count) => ({ set_leaf }) =>
	<Column width={fill} height={fill} overflow={overflow.scroll_y ()}>
		{Array.from({ length: count }, (_, i) => <Item key={i} i={i} register={i === 50 ? set_leaf : undefined}/>)}
	</Column>

// `expand` on both axes, in rows and columns, and rows whose height is `grow` with `fill` children (which are wrapped).
const Expand_group = ({ g, register }) =>
	<Row width={fill} height={160} layout_x={align.start ({ gap: 4 })}>
		<Column width={expand} height={fill}>
			<Box height={expand}>{Array.from({ length: 3 + g % 4 }, (_, i) => <Box key={i}>line {i}</Box>)}</Box>
			<Box height={expand ({ factor: 2 })}>{Array.from({ length: 6 }, (_, i) => <Box key={i}>line {i}</Box>)}</Box>
			<Box height={fill}>fill</Box>
		</Column>
		<Row height={grow} width={fill}>
			<Box height={40} width={30}>a</Box>
			<Box height={fill} width={fill} style={{ background: '#eee' }}>{g === 2 ? <Leaf register={register}/> : 'b'}</Box>
			<Box height={expand} width={fill}>c</Box>
		</Row>
	</Row>

const expand_groups = count => ({ set_leaf }) =>
	<Column width={fill} layout_y={align.start ({ gap: 4 })}>
		{Array.from({ length: count }, (_, g) => <Expand_group key={g} g={g} register={g === 2 ? set_leaf : undefined}/>)}
	</Column>

// Boxes with `ascended` relatives (as for tooltips or menus), which are rendered in the `Stack` and follow their origin.
const stack = count => ({ set_leaf }) =>
	<Column width={fill} layout_y={align.start ({ gap: 2 })}>
		{Array.from({ length: count }, (_, i) =>
			<Box
				key={i}
				width={200}
				height={20}
				ascended={[
					<Box anchor_x={[ 0, 1 ]} anchor_y={[ 0.5, 0.5 ]} height={fill} width={ratio (0.5)} style={{ background: '#333a' }}/>
				]}
			>
				{i === 3 ? <Leaf register={set_leaf}/> : `item ${i}`}
			</Box>
		)}
	</Column>

export const scenarios = {
	dashboard: dashboard(Dashboard_row, 40, 12),
	memo_dashboard: dashboard(Memo_dashboard_row, 40, 12),
	deep: deep(Deep, 120),
	memo_deep: deep(Memo_deep_child, 120),
	list: list(List_item, 600),
	memo_list: list(Memo_list_item, 600),
	expand: expand_groups(60),
	stack: stack(150)
}
