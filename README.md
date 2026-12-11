# builds React UI

A library of React components that abstract over HTML and CSS, for building UIs from high-level, simple expressions.

Inspired by [elm-ui](https://github.com/mdgriffith/elm-ui).

## API

### mount

A UI is mounted in a container: the viewport, or an element. Its root, a [layout box](#layout-boxes), is laid out as the child of a row with the height and width of the container, so its lengths mean what they mean anywhere else. In the viewport, the height of a root with each [length](#length) is:

- `px`: that height.
- `ratio`: that ratio of the viewport's height.
- `fill`: the viewport's height.
- `content`: the height of its content, less than the viewport's or more.
- `grow`: the height of its content, but no less than the viewport's.
- `expand`: the height of its content, but no more than the viewport's.

A root larger than its container overflows it, as any box larger than its parent does.

Mounting adds one element to the page, and changes nothing else but what `mount_to_body` says, so any number of UIs can be mounted, in the same container or one within another, and each is laid out as it would be alone, within a `Stack` of its own.

Each returns `{ render, unmount }`: `render (props)` renders the component with `props`, and `unmount ()` unmounts it and removes what mounting added.

```jsx
import { Box, fill, mount_to_body } from '#ui'

const { render, unmount } = mount_to_body ({}) (({ name }) =>
	<Box width={fill} height={fill}>Hello, {name}</Box>
)
render({ name: 'world' })
```

#### `mount_to_body (options) (component)`

The container is the viewport. It is in the body's flow, as the content of a page is, and what overflows it scrolls the document, as on any page whose `html` and `body` have `height: 100%`. While a UI is mounted to it, the body has no margin or padding, by a rule that the application's own style for the body overrides. Each UI mounted to the body has a viewport of its own, after those of the UIs mounted before it, so a UI that overflows its container overlaps those that follow.

The container is as tall as the viewport with the browser's interface shown (`svh`), so on a phone a page that fits does not reach below the screen.

`options.document` is the document whose viewport to mount in, such as an iframe's (default: the document the library is evaluated in).

#### `mount_to_element (element) (options) (component)`

The container is the element's content box. The element is left as it is, and what mounting adds is its last child. Where a length of the element comes from its content, a root with `fill` length on that axis has none, as for any child of a box whose length comes from its content.

The element can be in a shadow root, in another document, or within another UI.

### Layout boxes

Layout boxes are 2d boxes that may contain text or other layout boxes.

#### `Box`

`Box` may have only one child and is no different from a `Column` or `Row` with a single child.

#### `Column`

`Column` lays out its children across the Y axis (vertical).

#### `Row`

`Row` lays out its children across the X axis (horizontal).

#### Layout box props

##### `anchor_x={[ number, number ]}`, `anchor_y={[ number, number ]}`

These properties only apply to [`relatives`](#relatives).

default: `[ 0, 0 ]`

The first number represents a point on the relative box, and the second number represents a point on the origin box. `0` refers to the start of the box along the axis, and `1` refers to the end of the box along the axis. `anchor_x={[ 0.5, 1 ]}` means to position the horizontal center (0.5) of the relative box on the right (1) of the origin box.

```jsx
<Row
	foreground={[
		<Box anchor_x={[ 0.5, 0.5 ]} anchor_y={[ 0.5, 0.5 ]}>
			This box is horizontally and vertically centered in the row and in front of the row's children.
		</Box>
	]}
>
	{children}
</Row>
```

##### `ascended={[layout_boxes]}`

Place components relatively close to the front of the current [`Stack`](#stack).

See [`Stack`](#stack) and [`relatives`](#relatives).

##### `background={[layout_boxes]}`

Place components behind children.

See [`relatives`](#relatives).

##### `class_name={string}`

Apply [class](https://developer.mozilla.org/en-US/docs/Web/HTML/Global_attributes/class) attribute to the underlying dom node.

##### `descended={[layout_boxes]}`

Place components relatively close to the back of the current [`Stack`](#stack).

See [`Stack`](#stack) and [`relatives`](#relatives).

##### `element_props={object}`

Pass props to the underlying React element. This prop is a temporary approach to accessing some behavior not yet available through this library's API.

```js
<Box element_props={{ onClick: handle_the_click }}></Box>
```

##### `foreground={[layout_boxes]}`

Place components in front of children.

See [`relatives`](#relatives).

##### `height={length}`

default: `content`

See [length](#length).

##### `width={length}`

default: `content`

See [length](#length).

##### `layout_x={layout}`

See [layout](#layout).

default: `align.start`

##### `layout_y={layout}`

See [layout](#layout).

default: `align.start`

##### `padding={{ bottom = 0, left = 0, right = 0, top = 0 }}`

Apply padding to the inner edges of the box. For convenience, use `edges (n)`, `edges.x (n)` `edges.y (n)`, and `edges.xy (nx) (ny)`.

```jsx
import { Box, edges } from '#ui'

<Box padding={{ left: 10 }}></Box>

{/* These are equivalent: */}
<Box padding={{ left: 10, right: 10 }}></Box>
<Box padding={edges.x (10)}></Box>

{/* These are equivalent: */}
<Box padding={{ top: 10, bottom: 10 }}></Box>
<Box padding={edges.y (10)}></Box>

{/* These are equivalent: */}
<Box padding={{ bottom: 20, left: 10, right: 10, top: 20 }}></Box>
<Box padding={edges.xy (10) (20)}></Box>

{/* These are equivalent: */}
<Box padding={{ bottom: 10, left: 10, right: 10, top: 10 }}></Box>
<Box padding={edges (10)}></Box>
```

##### `offset_x={number}`

`offset_x` arbitrarily moves a box along the x axis by the given number of pixels. The layout the box is within is unaffected; it is as though the box is in its original position.

##### `offset_y={number}`

`offset_y` arbitrarily moves a box along the x axis by the given number of pixels. The layout the box is within is unaffected; it is as though the box is in its original position.

##### `overflow={overflow}`

See [overflow](#overflow).

default: `overflow.visible`

Configures the handling of overflow, which is when a box's content exceeds its bounds.

##### `style={{ [property]: value }}`

Apply inline styles to the underlying dom node. See [React's style prop](https://reactjs.org/docs/dom-elements.html#style).

##### `tag={string}`

default: `'div'`

The [tag name](https://developer.mozilla.org/en-US/docs/Web/HTML/Element) to use to create the underlying dom node.

#### edges

##### `edges (number)`

Shorthand for `{ bottom: number, left: number, right: number, top: number }`.

##### `edges.x (number)`

Shorthand for `{ left: number, right: number }`.

##### `edges.y (number)`

Shorthand for `{ bottom: number, top: number }`.

##### `edges.xy (number_x) (number_y)`

Shorthand for `{ bottom: number_y, left: number_x, right: number_x, top: number_y }`.

#### layout

`gap` is a number of pixels of space on the layout axis between layout children.

##### `align.start`, `align.start ({ gap: number })`

Layout children from the start of the layout axis (top edge of column, left edge of row).

`align.start` is shorthand for `align.start ({ gap: 0 })`.

##### `align.center`, `align.start ({ gap: number })`

Layout children from the center of the layout axis (children or centered on the axis).

`align.center` is shorthand for `align.center ({ gap: 0 })`.

##### `align.end`, `align.end ({ gap: number })`

Layout children from the end of the layout axis (botton edge of column, right edge of row).

`align.end` is shorthand for `align.end ({ gap: 0 })`.

##### `align.space_around`

Distribute equal space on each side of layout children.

##### `align.space_between`

Distribute equal space between layout children.

##### `align.space_evenly`

Distribute equal space around layout children.

#### length

These are values that can be provided as `height` and `width`. For convenience, a number can be passed as a length, and it will be interpreted as a number of `px`.

"Content" refers to what is in a box, also known as its "layout child(ren)".

"Remaining length" refers to the parent length minus the lengths specifically claimed by its children (px lengths, `grow` and `content` content lengths).

##### `px (number)`

A number of pixels.

##### `ratio (number)`

A ratio of the parent length not derived from its content.

```jsx
import { Box, Row, ratio } from '#ui'

<Box height={100}>
	{/* The following box has a height of 50px (100 * 0.5). */}
	<Box height={ratio(0.5)}></Box>
</Box>
```

Because `content` and `grow` lengths are computed from content, a ratio of a `content` or `grow` length parent is always 0.

```jsx
<Row height={content} width={content}>
	<Box height={100} width={100}></Box>
	{/* The following box has a height and width of 0, because its parent's height and width are `content` */}
	<Box height={ratio(0.5)} width={ratio(0.5)}></Box>
</Row>
```

##### `grow`, `grow ({ factor: number })`

`grow` means to be at least the length of content plus a portion of remaining parent length, which is distributed according to `factor`.
Siblings with `grow ({ factor: 1 })` will grow by equal amounts.

`grow` is shorthand for `grow ({ factor: 1 })`.

A child of a `Row` with `height={grow}` is rendered within another element, which takes its place in the row and is the height of the row. That is what allows the box to be taller than the row where its content is, with its height known to its children.

##### `content`

`content` means to be same length as content (what is in the box). This is the default value for box `height` and `width`.

`content` is equivalent to `grow ({ factor: 0 })`.

##### `expand`, `expand({ factor = 1 })`

`expand` means to be the same length as content, but no greater than a portion of parent length, which is distributed according to `factor`.

`expand` is shorthand for `expand ({ factor: 1 })`

When there is enough parent length for every `expand` sibling to be the length of its content, each is, and the length that remains is for `grow` and `fill` siblings.

When there is not, the parent length not claimed by other siblings (px lengths, `content` lengths, and the content lengths of `grow` siblings) is distributed among the `expand` siblings in proportion to `factor`. A sibling whose content is shorter than its portion is the length of its content, and the length it does not need is distributed among the others in the same way. `fill` siblings get no length.

```jsx
import { Box, Column, expand } from '#ui'

<Column height={300}>
	{/* The content of this box is shorter than its portion, so it has a height of 20. */}
	<Box height={expand}>
		<Box height={20}></Box>
	</Box>
	{/* The remaining 280 is distributed to these in proportion to factor, so they have heights of 70 and 210. */}
	<Box height={expand}>
		<Box height={500}></Box>
	</Box>
	<Box height={expand ({ factor: 3 })}>
		<Box height={500}></Box>
	</Box>
</Column>
```

Factors only have meaning relative to each other: factors of `0.5` and `1` distribute length the same as factors of `1` and `2`. A box with `expand ({ factor: 0 })` has no length.

Where a box does not share parent length with its siblings (the height of a child of a `Row`, the width of a child of a `Column`, and both lengths of a [relative](#relatives)), `expand` means to be the same length as content, but no greater than the parent length.

A box with `height={expand}` is rendered within another element of the same size, which takes its place in its parent. That is what allows the height of the box to be known to its children in all cases.

**NOTE:** Distributing height among `expand` children of a `Column` depends on browsers implementing `max-height: max-content` for children of a flex column. Chromium and WebKit do. Firefox does not yet ([bug 1672559](https://bugzilla.mozilla.org/show_bug.cgi?id=1672559)), so there, when a `Column` has more than one `expand` child, the browser still computes every length, but which children are limited to the height of their content and which to their portion is determined by script, whenever the lengths involved change, after layout and before paint. The lengths painted are the same as in other browsers. The differences are that code that measures boxes immediately after changing them, without waiting for a frame, can see lengths that are not final, and that script does not run when a page is laid out for print.

##### `fill`, `fill ({ factor = 1, maximum = Infinity })`

`fill` means to have a length that is a portion of remaining parent length, which is distrubuted according to `factor`, but no greater than `maximum`.

`fill` is shorthand for `fill ({ factor: 1, maximum: Infinity })`.

#### overflow

`overflow` is what a box does with content that does not fit in it. It changes no length and no position: a box that clips or scrolls is the same size, in the same place, with children of the same sizes in the same places, as it would be with visible overflow.

A scrollbar never takes space. Where the platform's scrollbar is displayed over the content, it is used as it is. Where the platform's scrollbar would take space from the content, it is not displayed, and one that is displayed over the content is rendered in its place: along the same edges, and displayed whenever there is something to scroll. Scrolling itself is always the platform's.

A box that clips or scrolls is rendered within another element of the same size, which takes its place in its parent.

Note that `scroll_x` hides overflow on the `y` axis and `scroll_y` hides overflow on the `x` axis. This is by necessity, as there cannot be overflow across a scrollbar.

##### `overflow.clip`

Hide all overflow.

##### `overflow.clip_x`

Hide overflow on the `x` axis. Overflow on the `y` axis is rendered.

##### `overflow.clip_y`

Hide overflow on the `y` axis. Overflow on the `x` axis is rendered.

##### `overflow.scroll ({ overscroll = { x = overscroll_default, y = overscroll_default } })`

All overflow is scrollable.

##### `overflow.scroll_x ({ overscroll = overscroll_default })`

Overflow on the `x` axis is scrollable. Overflow on the `y` axis is hidden.

##### `overflow.scroll_y ({ overscroll = overscroll_default })`

Overflow on the `y` axis is scrollable. Overflow on the `x` axis is hidden.

##### `overflow.visible`

Render all overflow. This is the default.

#### overscroll

`overscroll` configures [scroll chaining and boundary default actions](https://www.w3.org/TR/css-overscroll-1/#scroll-chaining-and-boundary-default-actions).

##### `overscroll_default`

Use the default scroll chaining and boundary default actions of the user agent.

##### `overscroll_disabled`

Disable scroll chaining and boundary default actions.

##### `overscroll_contained`

Disable scroll chaining. Boundary default actions local to the scroll container (e.g. overscroll glow effect) remain enabled.

#### relatives

A relative is a component that is expressed in the `ascended`, `background`, `descended`, or `foreground` properties of a layout box.

A relative is positioned and sized relative to the layout box (origin) on which it is expressed.

A relative has no effect on the size or position of its origin or its origin's children.

A relative is attached to its origin, and is not part of its origin's content. When its origin [clips or scrolls](#overflow) its content, a `background` or `foreground` relative stays where it is, is not clipped, and has no effect on how far the content can be scrolled. A relative that should move with the content belongs on the content.

Relatives use properties `anchor_x` and `anchor_y` to express x and y position relative to the origin box.

The [lengths](#length) of a relative refer to its origin, in place of a parent. A relative shares the length of its origin with nothing, so on either axis:

- `px` is a number of pixels.
- `ratio` is a ratio of the origin length, however the origin gets its length.
- `content` is the length of the relative's content.
- `grow` is the length of the relative's content, but no less than the origin length.
- `fill` is the origin length, but no greater than `maximum`. A `ratio` given as `maximum` is a ratio of the origin length.
- `expand` is the length of the relative's content, but no greater than the origin length.

A `factor` of 0 means no growth for `grow`, and no length for `fill` and `expand`. Other factors mean nothing to a relative, because there is nothing for it to share length with.

The height and width of a relative do not depend on each other, nor on its anchors.

```jsx
import { Box } from '#ui'

{/* This box has a relative box that is horizontally and vertically centered, twice as tall, the same width, and behind its layout children.*/}
<Box
	background={[
		<Box anchor_x={[ 0.5, 0.5 ]} anchor_y={[ 0.5, 0.5 ]} height={ratio(2)} width={fill}></Box>
	]}
>
</Box>

{/* This box has a relative box that is the same height and width and in front of its layout children.*/}
<Box
	foreground={[
		<Box height={fill} width={fill}></Box>
	]}
>
</Box>
```

### Stack

`Stack` is a span of z space, in which all children stack. Each successive child (including its children) is higher than the former (including its children).

Every layout box has a natural position in z space, above the box before it, and before the box after it. It can place other boxes in z space relative to its z position via its `ascended`, `background`, `descended`, and `foreground` properties. These further subdivide z space, and so do not conflict with the natural z stacking of boxes e.g. the foreground of a box is behind the background of its next sibling.

`background` is the z space before the box's children.

`foreground` is the z space after the box's children.

`ascended` expresses the intent for boxes to be as in front as possible without imposing exact opinions of 'how much in front'. This is conceptually similar to `<Box width={fill}>`, where the box expresses intent to take up as much width as possible, leaving the determination of how much width that is to the surrounding context. If from a higher view, you see that some ascended relatives should be restrained to a z space prior to others, you can wrap them in a `Stack` to specify the highest point in z space they can reach.

`ascended` is a nested `Stack` in the z space relatively close to the front of the most immediate `Stack`.

What is meant by "relatively close" is that how close it is to the front of the stack depends the z position of the origin box. If the first and second child of a stack ascend a relative, the second child's relative is closer to the front of the stack because the second child is closer to the front of the stack. 

The ascended z space from a box is itself a `Stack`, so if box A ascends a box, A1, and box B ascends a box, B1, and A1 ascends a box, A1A, then A1A is not above B1, because A1 and A1A are in a stack that is below the stack containing B1.

`descended` is analogous to `ascended`, except it pertains to the back of the stack, rather than the front.

This depicts the relative z space positions a layout box can place components.
```
ascended<---
           |
           |
foreground |
         >--
children
         >--
background |
           |
           |
descended<--
```

This depicts the order of relative z space positions including complex combinations e.g. a box in the foreground with a descended box.
```
					foreground ascendants
				ascendants
			children ascendants
		background ascendants
	foreground
children
	background
		foreground descendants
			children descendants
				descendants
					background descendants
```

Many applications will likely have all their z position concerns handled with this pattern:

```jsx
const App = () => {
	return <>
		<Stack>
			{/* most UI goes here */}
		</Stack>
		{/* modals and other such components go here */}
	</>
}
```

## React and Preact

The library works with React 18 and 19, and with Preact through `preact/compat`. For Preact, alias `react` and `react-dom` to `preact/compat`, and `react-dom/client` to `preact/compat/client`, as [Preact's documentation](https://preactjs.com/guide/v10/getting-started#aliasing-react-to-preact) describes. `react` and `react-dom` are optional peer dependencies, so they are not installed beside Preact.

## Development

Only Node.js (20 or later) and npm are needed. After `npm install`:

- `npm test` runs the tests in Chromium, Firefox and WebKit (Playwright's builds of them), with React 19. `npm test -- --react=all` runs them with React 18 and Preact as well, `--browsers=firefox` in one browser, and `npm test -- test/stack` (a file, a directory, or a glob) only some of them.
- `npm run debug -- test/expand.x.jsx` serves tests, or pages for trying things (`*.x.jsx`), at http://localhost:10001, and reloads them when a file changes. What they render is left mounted, to be inspected.
- `npm run build` builds `dist/`.
- `npm run bench` compares how long two versions of the library take, and `npm run equivalence` whether they render the same documents (see `bench/run.js` and `bench/equivalence.js`).

What these fetch (the browsers, and React 18 for its tests) and everything they write is in `local/`, which is not committed. Playwright's WebKit for Linux uses some of the system's libraries: where the system lacks any and has apt (Debian, Ubuntu), `npm test` downloads their packages, without installing them, and puts their libraries beside WebKit in `local/`.
