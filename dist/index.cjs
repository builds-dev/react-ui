var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.js
var index_exports = {};
__export(index_exports, {
  Box: () => Box,
  Column: () => Column,
  Row: () => Row,
  Stack: () => Stack,
  Stack_context: () => Stack_context,
  Ui_Context: () => Ui_Context,
  align: () => align_exports,
  body: () => body,
  body_root_element: () => body_root_element,
  content: () => content,
  create_mount_to_body: () => create_mount_to_body,
  create_mount_to_element: () => create_mount_to_element,
  edges: () => edges,
  expand: () => expand,
  fill: () => fill,
  format_length: () => format_length,
  grow: () => grow,
  inject_body_style: () => inject_body_style,
  mount_to_body: () => mount_to_body,
  mount_to_element: () => mount_to_element,
  overflow: () => overflow_exports,
  px: () => px,
  ratio: () => ratio,
  to_css_value: () => to_css_value,
  use_computation_x_context_value: () => use_computation_x_context_value
});
module.exports = __toCommonJS(index_exports);

// src/align.js
var align_exports = {};
__export(align_exports, {
  center: () => center,
  end: () => end,
  space_around: () => space_around,
  space_between: () => space_between,
  space_evenly: () => space_evenly,
  start: () => start
});
var create_align = (flex) => {
  const x2 = (options) => ({ flex, ...options });
  Object.assign(x2, { flex });
  return x2;
};
var start = create_align("flex-start");
var center = create_align("center");
var end = create_align("flex-end");
var space_around = { flex: "space-around" };
var space_between = { flex: "space-between" };
var space_evenly = { flex: "space-evenly" };

// src/Box.jsx
var import_react8 = require("react");

// src/length.js
var css_infinity = 1e8;
var convert_value = (x2) => x2 === Infinity ? css_infinity : x2;
var type_to_css = {
  px: (value) => value + "px",
  ratio: (value) => value * 100 + "%"
  // math: ({ name, parameters }) => name + '(' + parameters.map(to_css_value).join(', ') + ')'
};
var to_css_value = ({ type, value }) => type_to_css[type](convert_value(value));
var px = (value) => ({ type: "px", value });
var format_length = (length) => typeof length === "number" ? px(length) : length;
var ratio = (value) => ({ type: "ratio", value });
var grow = ((grow2) => Object.assign(grow2, grow2({ factor: 1 })))((value) => ({ type: "grow", value }));
var content = grow({ factor: 0 });
var expand = ((expand2) => Object.assign(expand2, expand2({ factor: 1 })))((value) => ({ type: "expand", value }));
var fill = ((fill2) => Object.assign(fill2, fill2({})))(({ factor = 1, maximum = Infinity }) => ({
  type: "fill",
  value: {
    factor,
    maximum: format_length(maximum)
  }
}));

// src/style_sheet.js
var prefix = "react_ui_";
var rules = [];
var copies = /* @__PURE__ */ new WeakMap();
var all_copies = /* @__PURE__ */ new Set();
var insert = (element, rule) => {
  try {
    element.sheet.insertRule(rule, element.sheet.cssRules.length);
  } catch (error) {
  }
};
var install_style_sheet = (root) => {
  const existing = copies.get(root);
  if (existing && existing.isConnected) {
    return;
  }
  const element = (root.ownerDocument || root).createElement("style");
  element.setAttribute("data-react-ui", "");
  if (root.head) {
    root.head.appendChild(element);
  } else {
    root.prepend(element);
  }
  copies.set(root, element);
  all_copies.add(new WeakRef(element));
  for (const rule of rules) {
    insert(element, rule);
  }
};
var add_rule = (rule) => {
  rules.push(rule);
  for (const reference of all_copies) {
    const element = reference.deref();
    if (element && element.sheet) {
      insert(element, rule);
    } else if (!element) {
      all_copies.delete(reference);
    }
  }
};
var define_class = (name, declarations, rules2 = {}) => {
  const class_name = prefix + name;
  const selector = "." + class_name;
  add_rule(`${selector} {${declarations}}`);
  for (const [rule_selector, rule_declarations] of Object.entries(rules2)) {
    add_rule(`${rule_selector.replaceAll("&", selector)} {${rule_declarations}}`);
  }
  return class_name;
};
if (typeof document !== "undefined") {
  install_style_sheet(document);
}

// src/layout.js
var compute_layout_length = (parent_length, length) => length.type === "ratio" && parent_length.type === "grow" ? 0 : to_css_value(length);
var compute_expand_limit = (factor) => factor > 0 ? "100%" : "0px";
var compute_style_for_cross_axis_height = (length, parent_length) => {
  const { type, value } = length;
  if (type === "grow") {
    return value.factor > 0 ? {
      // `alignSelf: 'stretch'` is necessary because percentage height doesn't work on children of flex rows.
      // For a child of a row, this is the style of the box's wrapper, which makes it no less than the height of its content (see `Row.jsx`).
      alignSelf: "stretch"
    } : null;
  } else if (type === "fill") {
    return {
      // `[length_name]: 0` prevents content from growing this length.
      height: "0",
      // The desired length is instead expressed by `[min_length_name]`.
      minHeight: value.factor > 0 ? `min(100%, ${compute_layout_length(parent_length, value.maximum)})` : "0px"
    };
  } else if (type === "expand") {
    return {
      maxHeight: compute_expand_limit(value.factor)
    };
  } else {
    return {
      height: compute_layout_length(parent_length, length)
    };
  }
};
var compute_style_for_cross_axis_width = (length, parent_length) => {
  const { type, value } = length;
  if (type === "grow") {
    return value.factor > 0 ? {
      minWidth: "100%"
    } : null;
  } else if (type === "fill") {
    return {
      // `[length_name]: 0` prevents content from growing this length.
      width: "0",
      // The desired length is instead expressed by `[min_length_name]`.
      minWidth: value.factor > 0 ? `min(100%, ${compute_layout_length(parent_length, value.maximum)})` : "0px"
    };
  } else if (type === "expand") {
    return {
      maxWidth: compute_expand_limit(value.factor)
    };
  } else {
    return {
      width: compute_layout_length(parent_length, length)
    };
  }
};
var compute_style_for_relative_length = (length_name, max_length_name, min_length_name) => (origin_length) => (length) => {
  const { type, value } = length;
  if (type === "grow") {
    return {
      [length_name]: "max-content",
      [min_length_name]: value.factor > 0 ? origin_length(1) : "auto"
    };
  } else if (type === "fill") {
    return {
      [length_name]: value.factor > 0 ? `min(${origin_length(1)}, ${value.maximum.type === "ratio" ? origin_length(value.maximum.value) : to_css_value(value.maximum)})` : "0px"
    };
  } else if (type === "expand") {
    const limit = value.factor > 0 ? origin_length(1) : "0px";
    return length_name === "width" ? { width: "max-content", maxWidth: limit } : { maxHeight: limit };
  } else if (type === "ratio") {
    return {
      [length_name]: origin_length(value)
    };
  } else {
    return {
      [length_name]: to_css_value(length)
    };
  }
};
var compute_height_style_for_relative = compute_style_for_relative_length("height", "maxHeight", "minHeight");
var compute_width_style_for_relative = compute_style_for_relative_length("width", "maxWidth", "minWidth");
var percentage_of_origin = (ratio2) => ratio2 * 100 + "%";
var px_of_origin = (origin_px) => (ratio2) => origin_px * ratio2 + "px";
var compute_position_style_for_relative_child = (anchor_x, anchor_y, offset_x = 0, offset_y = 0) => ({
  position: "absolute",
  left: anchor_x[1] * 100 + "%",
  top: anchor_y[1] * 100 + "%",
  transform: anchor_x[0] === 0 && anchor_y[0] === 0 && offset_x === 0 && offset_y === 0 ? null : `translate3d(calc(${anchor_x[0] * -100}% + ${offset_x}px), calc(${anchor_y[0] * -100}% + ${offset_y}px), 0)`
});
var compute_height_style_for_relative_child = compute_height_style_for_relative(percentage_of_origin);
var compute_width_style_for_relative_child = compute_width_style_for_relative(percentage_of_origin);
var compute_height_style_for_distant_relative = (origin_px) => compute_height_style_for_relative(px_of_origin(origin_px));
var compute_width_style_for_distant_relative = (origin_px) => compute_width_style_for_relative(px_of_origin(origin_px));
var expand_priority = 1e12;
var compute_style_for_main_axis_expand = (max_length_name, min_length_name) => (factor) => factor > 0 ? {
  flex: `${factor * expand_priority} 1 ${factor * 100}%`,
  [max_length_name]: "max-content",
  [min_length_name]: "0"
} : {
  flex: "0 0 0px",
  [min_length_name]: "0"
};
var compute_style_for_x_main_axis_length = (parent_length) => (length) => {
  const { type, value } = length;
  if (type === "grow") {
    return {
      flex: value.factor + " 0 auto"
    };
  } else if (type === "fill") {
    return {
      flex: value.factor + " 0 0",
      maxWidth: compute_layout_length(parent_length, value.maximum),
      /*
      	The default minimum is `min-content`,
      	which means the length will be no less than that of children,
      	whereas `fill` should constrain the length to the available space,
      	causing the children to overflow when there is not enough space.
      */
      minWidth: 0
    };
  } else if (type === "expand") {
    return compute_style_for_main_axis_expand("maxWidth", "minWidth")(value.factor);
  } else {
    return {
      /*
      	It is important to distinguish the semantics of `flex-basis` from `width`/`height`.
      	flex-basis of a child does not affect the height/width of a flex parent that gets its size from the child.
      	If a child is 100px wide, then for its flex parent to wrap around it and be 100px wide, the child must express `width: 100px` rather than `flex-basis: 100px`. If the child sets its width to 100px using flex-basis, then the flex parent that gets its width from that child will be 0px wide.
      */
      flex: "0 0 auto",
      width: compute_layout_length(parent_length, length)
    };
  }
};
var max_content_height_is_supported;
var supports_max_content_height = () => {
  if (max_content_height_is_supported === void 0 && typeof document !== "undefined") {
    const parent = document.createElement("div");
    const child = document.createElement("div");
    const content2 = document.createElement("div");
    parent.style.cssText = "display: flex; flex-direction: column; height: 2px; position: absolute; visibility: hidden;";
    child.style.cssText = "flex: 0 0 2px; max-height: max-content;";
    content2.style.cssText = "height: 1px;";
    child.appendChild(content2);
    parent.appendChild(child);
    document.documentElement.appendChild(parent);
    const height2 = child.offsetHeight;
    parent.remove();
    if (height2 > 0) {
      max_content_height_is_supported = height2 === 1;
    }
  }
  return max_content_height_is_supported === true;
};
var compute_style_for_expand_height_wrapper = (factor) => factor > 0 && !supports_max_content_height() ? {
  maxHeight: "100%",
  minHeight: "0"
} : compute_style_for_main_axis_expand("maxHeight", "minHeight")(factor);
var compute_style_for_y_main_axis_length = (parent_length) => (length) => {
  const { type, value } = length;
  if (type === "grow") {
    return {
      flex: value.factor + " 0 auto"
    };
  } else if (type === "fill") {
    return {
      flex: value.factor + " 0 0",
      maxHeight: compute_layout_length(parent_length, value.maximum),
      minHeight: 0
    };
  } else if (type === "expand") {
    return compute_style_for_expand_height_wrapper(value.factor);
  } else {
    return {
      /*
      	It is important to distinguish the semantics of `flex-basis` from `width`/`height`.
      	flex-basis of a child does not affect the height/width of a flex parent that gets its size from the child.
      	If a child is 100px wide, then for its flex parent to wrap around it and be 100px wide, the child must express `width: 100px` rather than `flex-basis: 100px`. If the child sets its width to 100px using flex-basis, then the flex parent that gets its width from that child will be 0px wide.
      */
      flex: "0 0 auto",
      height: compute_layout_length(parent_length, length)
    };
  }
};
var compute_position_style_for_layout_child = (anchor_x, anchor_y, offset_x = 0, offset_y = 0) => ({
  position: "relative",
  transform: (offset_x || offset_y) && "translate3d(" + offset_x + "px, " + offset_y + "px, 0)"
});
var compute_height_style_for_layout_x_child = (parent_height) => (height2) => compute_style_for_cross_axis_height(
  height2,
  parent_height
);
var compute_width_style_for_layout_x_child = compute_style_for_x_main_axis_length;
var compute_height_style_for_layout_y_child = compute_style_for_y_main_axis_length;
var compute_width_style_for_layout_y_child = (parent_width) => (width) => compute_style_for_cross_axis_width(
  width,
  parent_width
);
var cross_axis_align = {
  "flex-start": "flex-start",
  "center": "center",
  "flex-end": "flex-end",
  "space-around": "center",
  "space-between": "flex-start",
  "space-evenly": "center"
};
var contains_size = (length) => length.type === "px" || length.type === "ratio";
var compute_contain = (height2, width, overflow) => (overflow && overflow.overflowX === "hidden" && overflow.overflowY === "hidden" ? "layout paint" : "") + (height2 && width && contains_size(height2) && contains_size(width) ? " size" : "");
var compute_style_for_layout_x_parent = (layout_x, layout_y) => ({
  alignItems: cross_axis_align[layout_y.flex],
  justifyContent: layout_x.flex,
  columnGap: layout_x.gap && layout_x.gap + "px"
});
var compute_style_for_layout_y_parent = (layout_x, layout_y) => ({
  alignItems: cross_axis_align[layout_x.flex],
  justifyContent: layout_y.flex,
  rowGap: layout_y.gap && layout_y.gap + "px"
});
var overflow_wrapper = define_class("overflow_wrapper", `
	box-sizing: border-box;
	display: flex;
	flex-direction: row;
	align-items: stretch;
`);
var overflow_box_style = {
  flex: "1 1 auto",
  minHeight: "0",
  minWidth: "0",
  position: "relative"
};
var is_contained = (value) => value !== void 0 && value !== "visible";
var contains_overflow = (overflow) => Boolean(overflow) && (is_contained(overflow.overflow) || is_contained(overflow.overflowX) || is_contained(overflow.overflowY));
var layout_box_child_css = `
	box-sizing: border-box;
	display: flex;
`;
var column_css = `
	${layout_box_child_css}
	flex-direction: column;
`;
var box = define_class("box", column_css);
var column = define_class("column", column_css);
var row = define_class("row", `
	${layout_box_child_css}
	flex-direction: row;
`);

// src/Expand_height.jsx
var import_react = __toESM(require("react"), 1);

// src/expand_height_distribution.js
var tolerance = 0.05;
var columns = /* @__PURE__ */ new WeakMap();
var factors = /* @__PURE__ */ new WeakMap();
var modes = /* @__PURE__ */ new WeakMap();
var height = (node) => node.getBoundingClientRect().height;
var sum = (numbers) => numbers.reduce((a, b) => a + b, 0);
var depth = (node) => {
  let depth2 = 0;
  while (node = node.parentNode) {
    ++depth2;
  }
  return depth2;
};
var set_mode = (wrapper, mode) => {
  if (modes.get(wrapper) !== mode) {
    modes.set(wrapper, mode);
    wrapper.style.flex = mode === "cut" ? `${factors.get(wrapper) * expand_priority} 0 0%` : mode === "rigid" ? "0 0 auto" : "";
  }
};
var find_level = (items, available) => {
  const sorted = [...items].sort((a, b) => a.limit / a.factor - b.limit / b.factor);
  let remaining = available;
  let weight = sum(sorted.map((item) => item.factor));
  for (const item of sorted) {
    const level = remaining / weight;
    if (item.limit <= item.factor * level) {
      remaining -= item.limit;
      weight -= item.factor;
    } else {
      return Math.max(0, level);
    }
  }
  return Infinity;
};
var distribute = (column2) => {
  const state = columns.get(column2);
  if (!state) {
    return false;
  }
  const wrappers = [...state.wrappers];
  if (wrappers.length < 2) {
    wrappers.forEach((wrapper) => set_mode(wrapper, void 0));
    state.distributed = false;
    return false;
  }
  let changed = false;
  for (let pass = 0; pass < wrappers.length + 3; ++pass) {
    if (!state.distributed) {
      const shrunk = wrappers.map(height);
      wrappers.forEach((wrapper) => set_mode(wrapper, "rigid"));
      const content2 = wrappers.map(height);
      if (content2.every((x2, index) => x2 - shrunk[index] <= tolerance)) {
        wrappers.forEach((wrapper) => set_mode(wrapper, void 0));
        return changed;
      }
      const level = find_level(
        wrappers.map((wrapper, index) => ({ factor: factors.get(wrapper), limit: content2[index] })),
        sum(shrunk)
      );
      wrappers.forEach(
        (wrapper, index) => set_mode(wrapper, factors.get(wrapper) * level < content2[index] - tolerance ? "cut" : "rigid")
      );
      state.distributed = true;
      changed = true;
    } else {
      const items = wrappers.map((wrapper) => {
        const outer = height(wrapper);
        const inner = height(wrapper.firstElementChild);
        return {
          factor: factors.get(wrapper),
          // The height of content is known unless the child is cut and fills its wrapper.
          limit: modes.get(wrapper) === "rigid" ? outer : inner < outer - tolerance ? inner : Infinity,
          mode: modes.get(wrapper),
          outer,
          wrapper
        };
      });
      const level = find_level(items, sum(items.map((item) => item.outer)));
      const next = items.map(
        (item) => item.limit === Infinity || item.factor * level < item.limit - tolerance ? "cut" : "rigid"
      );
      if (next.every((mode) => mode === "rigid")) {
        wrappers.forEach((wrapper) => set_mode(wrapper, void 0));
        state.distributed = false;
        changed = true;
        continue;
      }
      if (next.every((mode, index) => mode === items[index].mode)) {
        return changed;
      }
      items.forEach((item, index) => set_mode(item.wrapper, next[index]));
      changed = true;
    }
  }
  return changed;
};
var observer;
var paused;
var get_observer = () => {
  if (!observer) {
    paused = /* @__PURE__ */ new Set();
    observer = new ResizeObserver((entries) => {
      const affected = /* @__PURE__ */ new Set();
      for (const { target } of entries) {
        const wrapper = factors.has(target) ? target : target.parentNode;
        if (wrapper && columns.has(wrapper.parentNode)) {
          affected.add(wrapper.parentNode);
        }
      }
      const outermost_first = [...affected].sort((a, b) => depth(a) - depth(b));
      for (const column2 of outermost_first) {
        if (distribute(column2)) {
          if (paused.size === 0) {
            requestAnimationFrame(() => {
              for (const wrapper of paused) {
                const state = columns.get(wrapper.parentNode);
                if (state && state.wrappers.has(wrapper) && state.wrappers.size > 1) {
                  observe(wrapper);
                }
              }
              paused.clear();
            });
          }
          for (const wrapper of columns.get(column2).wrappers) {
            unobserve(wrapper);
            paused.add(wrapper);
          }
        }
      }
    });
  }
  return observer;
};
var observe = (wrapper) => {
  get_observer().observe(wrapper);
  get_observer().observe(wrapper.firstElementChild);
};
var unobserve = (wrapper) => {
  get_observer().unobserve(wrapper);
  if (wrapper.firstElementChild) {
    get_observer().unobserve(wrapper.firstElementChild);
  }
};
var distribute_expand_height = (wrapper, factor) => {
  const column2 = wrapper.parentNode;
  let state = columns.get(column2);
  if (!state) {
    state = { distributed: false, wrappers: /* @__PURE__ */ new Set() };
    columns.set(column2, state);
  }
  state.wrappers.add(wrapper);
  factors.set(wrapper, factor);
  if (state.wrappers.size === 2) {
    state.wrappers.forEach(observe);
  } else if (state.wrappers.size > 2) {
    observe(wrapper);
  }
  distribute(column2);
  return () => {
    state.wrappers.delete(wrapper);
    if (observer) {
      unobserve(wrapper);
      paused.delete(wrapper);
      if (state.wrappers.size === 1) {
        state.wrappers.forEach(unobserve);
      }
    }
    set_mode(wrapper, void 0);
    modes.delete(wrapper);
    factors.delete(wrapper);
    if (state.wrappers.size === 0) {
      columns.delete(column2);
    }
    queueMicrotask(() => distribute(column2));
  };
};

// src/util/identity.js
var identity = (x2) => x2;

// src/Expand_height.jsx
var wrapper_css = `
	box-sizing: border-box;
	display: grid;
	grid-template-columns: 100%;
`;
var column_child_wrapper_css = `
	${wrapper_css}
	align-content: start;
	grid-template-rows: minmax(0, max-content);
`;
var column_child_wrapper = define_class("column_child_wrapper", column_child_wrapper_css);
var distributed_column_child_wrapper = define_class("distributed_column_child_wrapper", `
	${column_child_wrapper_css}
	flex: 0 1 auto;
`);
var wrapper_limited_by_parent = define_class("wrapper_limited_by_parent", `
	${wrapper_css}
	grid-template-rows: minmax(0, 1fr);
`);
var relative_wrapper = define_class("relative_wrapper", `
	box-sizing: border-box;
	display: flex;
	flex-direction: row;
	align-items: stretch;
`);
var relative_box_width_style = { flex: "none", minWidth: "0", width: "100%" };
var box_height_style = { minHeight: "0" };
var Distributed_column_child_wrapper = ({ children, factor, style }) => {
  const ref = (0, import_react.useRef)();
  (0, import_react.useLayoutEffect)(
    () => distribute_expand_height(ref.current, factor),
    [factor]
  );
  return /* @__PURE__ */ import_react.default.createElement("div", { className: distributed_column_child_wrapper, ref, style }, children);
};
var wrap_column_child = (parent_width, child_height, child_width) => (component) => {
  const { factor } = child_height.value;
  const style = {
    ...compute_style_for_expand_height_wrapper(factor),
    ...compute_width_style_for_layout_y_child(parent_width)(child_width)
  };
  return factor > 0 && !supports_max_content_height() ? /* @__PURE__ */ import_react.default.createElement(Distributed_column_child_wrapper, { factor, style }, component) : /* @__PURE__ */ import_react.default.createElement("div", { className: column_child_wrapper, style }, component);
};
var wrap_row_child = (parent_height, parent_width, child_height, child_width) => (component) => /* @__PURE__ */ import_react.default.createElement(
  "div",
  {
    className: wrapper_limited_by_parent,
    style: {
      ...compute_height_style_for_layout_x_child(parent_height)(child_height),
      ...compute_width_style_for_layout_x_child(parent_width)(child_width)
    }
  },
  component
);
var wrap_relative = (height_style, width_style) => (component) => {
  const { display, left, position, top, transform, ...style } = component.props.style;
  return /* @__PURE__ */ import_react.default.createElement(
    "div",
    {
      className: relative_wrapper,
      style: {
        display,
        left,
        position,
        top,
        transform,
        ...height_style,
        ...width_style
      }
    },
    (0, import_react.cloneElement)(component, { style: { ...style, position: "relative" } })
  );
};
var compute_expand_height_row_child = (parent_height, parent_width) => (child_height, child_width) => [
  box_height_style,
  null,
  wrap_row_child(parent_height, parent_width, child_height, child_width)
];
var compute_expand_height_relative = (height_style, width_style) => [
  box_height_style,
  relative_box_width_style,
  wrap_relative(height_style, width_style)
];
var use_computation_y_context_value = (height2, width) => (child_height, child_width) => child_height.type === "expand" ? [
  box_height_style,
  null,
  wrap_column_child(width, child_height, child_width)
] : [
  compute_height_style_for_layout_y_child(height2)(child_height),
  compute_width_style_for_layout_y_child(width)(child_width),
  identity
];

// src/Layout_box.jsx
var import_react7 = __toESM(require("react"), 1);

// src/lib.js
var join_classnames = (...a) => {
  if (a[0]) {
    let x2 = a[0];
    for (let i = 1; i < a.length; ++i) {
      if (a[i]) {
        x2 = x2 + " " + a[i];
      }
    }
    return x2;
  }
};
var padding_to_css = ({ bottom = 0, left = 0, right = 0, top = 0 }) => top + "px " + right + "px " + bottom + "px " + left + "px";

// src/Box_child_style_context.js
var import_react2 = require("react");
var Box_child_context = (0, import_react2.createContext)();
var box_child_context_value = (lengths, position) => ({ lengths, position });

// src/Scrollbar.jsx
var import_react3 = __toESM(require("react"), 1);
var platform_thickness;
var platform_scrollbar_thickness = () => {
  if (platform_thickness === void 0 && typeof document !== "undefined") {
    const node = document.createElement("div");
    node.style.cssText = "height: 100px; overflow: scroll; position: absolute; visibility: hidden; width: 100px;";
    document.documentElement.appendChild(node);
    const { clientWidth, offsetWidth } = node;
    node.remove();
    if (offsetWidth > 0) {
      platform_thickness = offsetWidth - clientWidth;
    }
  }
  return platform_thickness || 0;
};
var without_platform_scrollbar = define_class("without_platform_scrollbar", `
	scrollbar-width: none;
`, {
  "&::-webkit-scrollbar": `
		display: none;
	`
});
var bar = define_class("scrollbar", `
	position: absolute;
	touch-action: none;
	user-select: none;
	-webkit-user-select: none;
`);
var thumb = define_class("scrollbar_thumb", `
	position: absolute;
	border-radius: 100px;
	background: rgba(128, 128, 128, 0.55);
`, {
  "&:hover, &[data-dragging]": `
		background: rgba(128, 128, 128, 0.85);
	`
});
var scrollbar_thickness = 10;
var minimum_thumb_length = 20;
var thumb_inset = 2;
var axes = {
  x: {
    client_length: "clientWidth",
    end: "insetInlineEnd",
    scroll_length: "scrollWidth",
    scroll_position: "scrollLeft",
    pointer_position: "clientX",
    rect_start: "left",
    thumb_length: "width",
    translate: "translateX",
    wheel_delta: "deltaX"
  },
  y: {
    client_length: "clientHeight",
    end: "bottom",
    scroll_length: "scrollHeight",
    scroll_position: "scrollTop",
    pointer_position: "clientY",
    rect_start: "top",
    thumb_length: "height",
    translate: "translateY",
    wheel_delta: "deltaY"
  }
};
var measure = (axis, box2, bar_node) => {
  const client_length = box2[axis.client_length];
  const range = box2[axis.scroll_length] - client_length;
  const bar_length = bar_node[axis.client_length];
  const thumb_length = range > 0 ? Math.min(bar_length, Math.max(minimum_thumb_length, bar_length * client_length / (client_length + range))) : bar_length;
  return { client_length, range, thumb_length, travel: bar_length - thumb_length };
};
var is_reversed = (axis, box2) => axis === axes.x && getComputedStyle(box2).direction === "rtl";
var can_scroll = (axis, box2) => box2[axis.scroll_length] > box2[axis.client_length];
var Scrollbar = ({ axis, box: box2, other_axis, style }) => {
  const bar_ref = (0, import_react3.useRef)();
  const thumb_ref = (0, import_react3.useRef)();
  const drag = (0, import_react3.useRef)(null);
  (0, import_react3.useLayoutEffect)(
    () => {
      const box_node = box2.current;
      const bar_node = bar_ref.current;
      const thumb_node = thumb_ref.current;
      if (!box_node) {
        return;
      }
      const update = () => {
        bar_node.style.display = "";
        bar_node.style[axis.end] = (other_axis && can_scroll(other_axis, box_node) ? scrollbar_thickness : 0) + "px";
        const { range, thumb_length, travel } = measure(axis, box_node, bar_node);
        if (range > 0) {
          const position = box_node[axis.scroll_position];
          const fraction = Math.min(1, Math.max(0, (is_reversed(axis, box_node) ? range + position : position) / range));
          thumb_node.style[axis.thumb_length] = thumb_length + "px";
          thumb_node.style.transform = `${axis.translate}(${fraction * travel}px)`;
        } else {
          bar_node.style.display = "none";
        }
      };
      const resize_observer = new ResizeObserver(update);
      resize_observer.observe(box_node);
      for (const child of box_node.children) {
        resize_observer.observe(child);
      }
      const mutation_observer = new MutationObserver((mutations) => {
        for (const mutation of mutations) {
          for (const node of mutation.addedNodes) {
            if (node.nodeType === 1) {
              resize_observer.observe(node);
            }
          }
          for (const node of mutation.removedNodes) {
            if (node.nodeType === 1) {
              resize_observer.unobserve(node);
            }
          }
        }
        update();
      });
      mutation_observer.observe(box_node, { childList: true });
      const on_wheel = (event) => {
        const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? box_node[axis.client_length] : 1;
        box_node.scrollLeft += event.deltaX * unit;
        box_node.scrollTop += event.deltaY * unit;
        event.preventDefault();
      };
      box_node.addEventListener("scroll", update, { passive: true });
      bar_node.addEventListener("wheel", on_wheel, { passive: false });
      update();
      return () => {
        resize_observer.disconnect();
        mutation_observer.disconnect();
        box_node.removeEventListener("scroll", update);
        bar_node.removeEventListener("wheel", on_wheel);
      };
    },
    [axis, box2, other_axis]
  );
  const on_pointer_down = (event) => {
    const box_node = box2.current;
    if (event.button !== 0 || !box_node) {
      return;
    }
    event.preventDefault();
    const pointer = event[axis.pointer_position];
    if (event.target === thumb_ref.current) {
      drag.current = { pointer, position: box_node[axis.scroll_position] };
      thumb_ref.current.setAttribute("data-dragging", "");
      try {
        thumb_ref.current.setPointerCapture(event.pointerId);
      } catch (error) {
      }
    } else {
      const before_thumb = pointer < thumb_ref.current.getBoundingClientRect()[axis.rect_start];
      box_node[axis.scroll_position] += (before_thumb ? -1 : 1) * box_node[axis.client_length];
    }
  };
  const on_pointer_move = (event) => {
    const box_node = box2.current;
    if (drag.current && box_node) {
      const { range, travel } = measure(axis, box_node, bar_ref.current);
      if (travel > 0) {
        box_node[axis.scroll_position] = drag.current.position + (event[axis.pointer_position] - drag.current.pointer) * range / travel;
      }
    }
  };
  const on_pointer_end = () => {
    drag.current = null;
    thumb_ref.current.removeAttribute("data-dragging");
  };
  return /* @__PURE__ */ import_react3.default.createElement(
    "div",
    {
      "aria-hidden": "true",
      className: bar,
      "data-scrollbar": axis === axes.x ? "x" : "y",
      onPointerDown: on_pointer_down,
      ref: bar_ref,
      style
    },
    /* @__PURE__ */ import_react3.default.createElement(
      "div",
      {
        className: thumb,
        onPointerMove: on_pointer_move,
        onPointerUp: on_pointer_end,
        onPointerCancel: on_pointer_end,
        ref: thumb_ref,
        style: axis === axes.x ? { bottom: thumb_inset, top: thumb_inset, left: 0 } : { left: thumb_inset, right: thumb_inset, top: 0 }
      }
    )
  );
};
var Scrollbars = ({ box: box2, x: x2, y: y2 }) => /* @__PURE__ */ import_react3.default.createElement(import_react3.default.Fragment, null, x2 ? /* @__PURE__ */ import_react3.default.createElement(Scrollbar, { axis: axes.x, box: box2, other_axis: y2 ? axes.y : null, style: { bottom: 0, height: scrollbar_thickness, insetInlineStart: 0 } }) : null, y2 ? /* @__PURE__ */ import_react3.default.createElement(Scrollbar, { axis: axes.y, box: box2, other_axis: x2 ? axes.x : null, style: { top: 0, width: scrollbar_thickness, insetInlineEnd: 0 } }) : null);

// src/same.js
var same_length = (a, b) => {
  if (a === b) {
    return true;
  }
  if (!a || !b || a.type !== b.type) {
    return false;
  }
  const x2 = a.value;
  const y2 = b.value;
  if (x2 === y2) {
    return true;
  }
  if (!x2 || !y2 || typeof x2 !== "object" || typeof y2 !== "object") {
    return false;
  }
  return a.type === "fill" ? x2.factor === y2.factor && same_length(x2.maximum, y2.maximum) : (a.type === "grow" || a.type === "expand") && x2.factor === y2.factor;
};
var same_layout = (a, b) => a === b || !!a && !!b && a.flex === b.flex && a.gap === b.gap;
var same_anchor = (a, b) => a === b || !!a && !!b && a[0] === b[0] && a[1] === b[1];
var same_properties = (a, b) => {
  if (a === b) {
    return true;
  }
  if (!a || !b || typeof a !== "object" || typeof b !== "object") {
    return false;
  }
  let count = 0;
  for (const key in a) {
    if (Object.prototype.hasOwnProperty.call(a, key)) {
      if (!Object.prototype.hasOwnProperty.call(b, key) || a[key] !== b[key]) {
        return false;
      }
      ++count;
    }
  }
  for (const key in b) {
    if (Object.prototype.hasOwnProperty.call(b, key)) {
      --count;
    }
  }
  return count === 0;
};

// src/Stack.jsx
var import_react5 = __toESM(require("react"), 1);

// src/util/react.js
var import_react4 = require("react");
var map = (f) => (x2) => (0, import_react4.useMemo)(() => f(x2), [x2]);
var map_all = (f) => (...x2) => (0, import_react4.useMemo)(() => f(...x2), x2);

// src/Stack.jsx
var random_id = () => window.crypto.getRandomValues(new Uint32Array(1))[0].toString(16);
var Stack_context = (0, import_react5.createContext)();
var find_insert_index = (nodes, node) => {
  let i = nodes.size;
  while (i > 0) {
    const x2 = node.compareDocumentPosition(nodes.get(i - 1));
    if (x2 & Node.DOCUMENT_POSITION_PRECEDING) {
      break;
    }
    --i;
  }
  return i;
};
var assign_keys = (elements) => elements.map(
  (x2, index) => x2 ? x2.key === null ? (0, import_react5.cloneElement)(x2, { key: index }) : x2 : null
);
var followers = /* @__PURE__ */ new Set();
var frame_rects = /* @__PURE__ */ new Map();
var frame_request_id = null;
var measure2 = (node) => {
  let rect = frame_rects.get(node);
  if (rect === void 0) {
    rect = node.getBoundingClientRect();
    frame_rects.set(node, rect);
  }
  return rect;
};
var on_frame = () => {
  frame_request_id = null;
  for (const follower of followers) {
    try {
      follower();
    } catch (error) {
      followers.delete(follower);
      if (typeof reportError === "function") {
        reportError(error);
      } else {
        setTimeout(() => {
          throw error;
        });
      }
    }
  }
  frame_rects.clear();
  if (followers.size > 0 && frame_request_id === null) {
    frame_request_id = window.requestAnimationFrame(on_frame);
  }
};
var follow = (follower) => {
  followers.add(follower);
  if (frame_request_id === null) {
    frame_request_id = window.requestAnimationFrame(on_frame);
  }
  return () => {
    followers.delete(follower);
    if (followers.size === 0 && frame_request_id !== null) {
      window.cancelAnimationFrame(frame_request_id);
      frame_request_id = null;
    }
  };
};
var Representative = ({ node, origin_node, children }) => {
  const [node_height, set_node_height] = (0, import_react5.useState)(0);
  const [node_width, set_node_width] = (0, import_react5.useState)(0);
  const [position_offset, set_position_offset] = (0, import_react5.useState)(null);
  (0, import_react5.useEffect)(
    () => {
      if (!node) {
        return;
      }
      let cached_rect = {};
      let cached_origin_rect = {};
      return follow(() => {
        const rect = measure2(node);
        const origin_rect = measure2(origin_node);
        if (rect.height !== cached_rect.height) {
          set_node_height(rect.height);
        }
        if (rect.width !== cached_rect.width) {
          set_node_width(rect.width);
        }
        if (rect.left !== cached_rect.left || rect.top !== cached_rect.top || origin_rect.left !== cached_origin_rect.left || origin_rect.top !== cached_origin_rect.top) {
          set_position_offset({ left: rect.left - origin_rect.left, top: rect.top - origin_rect.top });
        }
        cached_rect = rect;
        cached_origin_rect = origin_rect;
      });
    },
    [node]
  );
  const box_child_height_style_context_value = map(compute_height_style_for_distant_relative)(node_height);
  const box_child_width_style_context_value = map(compute_width_style_for_distant_relative)(node_width);
  const box_child_position_style_context_value = map_all(
    (position_offset2, parent_height, parent_width) => (anchor_x, anchor_y, offset_x = 0, offset_y = 0, ref) => position_offset2 === null ? { display: "none" } : {
      position: "absolute",
      transform: `translate3d(calc(${anchor_x[0] * -100}% + ${position_offset2.left + parent_width * anchor_x[1] + offset_x}px), calc(${anchor_y[0] * -100}% + ${position_offset2.top + parent_height * anchor_y[1] + offset_y}px), 0)`
    }
  )(position_offset, node_height, node_width);
  const child_computation_context_value = map_all((height_style_for, width_style_for) => (height2, width) => {
    const height_style = height_style_for(height2);
    const width_style = width_style_for(width);
    return height2.type === "expand" ? compute_expand_height_relative(height_style, width_style) : [height_style, width_style, identity];
  })(box_child_height_style_context_value, box_child_width_style_context_value);
  const child_context_value2 = map_all(box_child_context_value)(child_computation_context_value, box_child_position_style_context_value);
  return /* @__PURE__ */ import_react5.default.createElement(Box_child_context.Provider, { value: child_context_value2 }, children);
};
var Stack = ({ children }) => {
  const stack_dom_ref = (0, import_react5.useRef)();
  const [ascendants, set_ascendants] = (0, import_react5.useState)([]);
  const [descendants, set_descendants] = (0, import_react5.useState)([]);
  const [state] = (0, import_react5.useState)(() => {
    const state2 = {
      ascendant_groups: [],
      descendant_groups: [],
      indexes: /* @__PURE__ */ new Map(),
      /*
      	`initializing` is used to avoid comparing dom nodes to determine the index of a component when a component registers during the first render of a `Stack`.
      	During the first render, every call to `register` should be for a subsequent component in the source order, so it will just use the next index.
      */
      initializing: true,
      members: /* @__PURE__ */ new Map(),
      register: (node) => {
        const id = random_id();
        const index = state2.initializing ? state2.members.size : find_insert_index(state2.indexes, node);
        for (let i = state2.members.size - 1; i >= index; --i) {
          const node2 = state2.indexes.get(i);
          const index2 = i + 1;
          state2.members.set(node2, index2);
          state2.indexes.set(index2, node2);
          state2.ascendant_groups[index2] = state2.ascendant_groups[i];
          state2.descendant_groups[index2] = state2.descendant_groups[i];
        }
        state2.members.set(node, index);
        state2.indexes.set(index, node);
        state2.ascendant_groups[index] = void 0;
        state2.descendant_groups[index] = void 0;
        return {
          update_ascendants: (ascendants2) => {
            const index2 = state2.members.get(node);
            state2.ascendant_groups[index2] = ascendants2.length ? /* @__PURE__ */ import_react5.default.createElement(Representative, { key: id, node, origin_node: stack_dom_ref.current.parentNode }, assign_keys(ascendants2)) : void 0;
            set_ascendants(state2.ascendant_groups.flat());
          },
          update_descendants: (descendants2) => {
            const index2 = state2.members.get(node);
            state2.descendant_groups[index2] = descendants2.length ? /* @__PURE__ */ import_react5.default.createElement(Representative, { key: id, node, origin_node: stack_dom_ref.current.parentNode }, assign_keys(descendants2)) : void 0;
            set_descendants(state2.descendant_groups.flat());
          },
          unregister: () => {
            const index2 = state2.members.get(node);
            state2.members.delete(node);
            state2.indexes.delete(index2);
            for (let i = index2; i < state2.members.size; ++i) {
              const node2 = state2.indexes.get(i + 1);
              state2.members.set(node2, i);
              state2.indexes.set(i, node2);
              state2.indexes.delete(i + 1);
              state2.ascendant_groups[i] = state2.ascendant_groups[i + 1];
              state2.descendant_groups[i] = state2.descendant_groups[i + 1];
            }
            state2.ascendant_groups.pop();
            state2.descendant_groups.pop();
            set_ascendants(state2.ascendant_groups.flat());
            set_descendants(state2.descendant_groups.flat());
          }
        };
      }
    };
    return state2;
  });
  (0, import_react5.useEffect)(() => {
    state.initializing = false;
  }, [state]);
  return /* @__PURE__ */ import_react5.default.createElement(import_react5.default.Fragment, null, /* @__PURE__ */ import_react5.default.createElement("div", { style: { display: "none" }, ref: stack_dom_ref }), /* @__PURE__ */ import_react5.default.createElement(Stack_context.Provider, { value: state }, descendants.length ? /* @__PURE__ */ import_react5.default.createElement(Stack, null, descendants) : null, children, ascendants.length ? /* @__PURE__ */ import_react5.default.createElement(Stack, null, ascendants) : null));
};

// src/Layout_box.jsx
var combine_styles_as_layout_box_child = (height_style_as_layout_box_child, width_style_as_layout_box_child, position_style_as_layout_box_child) => ({
  ...height_style_as_layout_box_child,
  ...width_style_as_layout_box_child,
  ...position_style_as_layout_box_child
});
var combine_component_styles = (contain, overflow, padding, style_as_layout_parent, style_in_place, prop_style) => ({
  contain,
  padding,
  ...overflow,
  ...style_as_layout_parent,
  ...style_in_place,
  ...prop_style
});
var relative_child_computation_context_value = (height2, width) => {
  const height_style = compute_height_style_for_relative_child(height2);
  const width_style = compute_width_style_for_relative_child(width);
  return height2.type === "expand" ? compute_expand_height_relative(height_style, width_style) : [height_style, width_style, identity];
};
var relative_child_context_value = box_child_context_value(relative_child_computation_context_value, compute_position_style_for_relative_child);
var with_default_key = (x2, default_key) => x2.key === null ? import_react7.default.cloneElement(x2, { key: default_key }) : x2;
var prepare_relatives = (relatives) => relatives ? /* @__PURE__ */ import_react7.default.createElement(Box_child_context.Provider, { value: relative_child_context_value }, relatives.map(with_default_key)) : null;
var unset = /* @__PURE__ */ Symbol("unset");
var create_state = () => ({
  // A ref to the element, which is also given to the box's `Scrollbars`, and the ref given to the box (see `set_node`).
  box: { current: void 0 },
  ref: unset,
  set_node: void 0,
  // The registration of this box with its `Stack`, while it has `ascended` or `descended` relatives, and what it was last given.
  stack: null,
  stack_node: null,
  stack_ascended: void 0,
  stack_descended: void 0,
  // props, and their normalized values
  height_prop: unset,
  height: unset,
  width_prop: unset,
  width: unset,
  layout_x: unset,
  layout_y: unset,
  anchor_x: unset,
  anchor_y: unset,
  overflow: unset,
  prop_style: unset,
  padding_prop: unset,
  padding: void 0,
  // computed values, and what they were computed from
  class_name: unset,
  layout_class_name: unset,
  class_replaces_scrollbar: unset,
  className: void 0,
  wrapped_overflow: unset,
  is_wrapped: void 0,
  lengths_compute: unset,
  lengths_height: unset,
  lengths_width: unset,
  lengths: void 0,
  contain_height: unset,
  contain_width: unset,
  contain_overflow: unset,
  contain: void 0,
  parent_compute: unset,
  parent_layout_x: unset,
  parent_layout_y: unset,
  style_as_layout_parent: void 0,
  position_compute: unset,
  position_anchor_x: unset,
  position_anchor_y: unset,
  position_offset_x: unset,
  position_offset_y: unset,
  position_node: unset,
  position_style: void 0,
  in_place_height: unset,
  in_place_width: unset,
  in_place_position: unset,
  style_as_layout_box_child: void 0,
  style_contain: unset,
  style_overflow: unset,
  style_padding: unset,
  style_parent: unset,
  style_in_place: unset,
  style_prop: unset,
  style: void 0,
  child_compute: unset,
  child_height: unset,
  child_width: unset,
  child_context_value: void 0,
  background_prop: unset,
  background: null,
  foreground_prop: unset,
  foreground: null
});
var anchor_default = [0, 0];
var prepare_anchor = (x2) => x2 || anchor_default;
var prepare_layout = (x2) => x2 || start;
var prepare_length = (x2) => x2 == void 0 ? content : format_length(x2);
var prepare_padding = (x2) => x2 && padding_to_css(x2);
var prepare_tag = (x2) => x2 || "div";
var render_layout_box = ({
  ascended,
  anchor_x: prop_anchor_x,
  anchor_y: prop_anchor_y,
  background: prop_background,
  children,
  class_name,
  descended,
  element_props,
  foreground: prop_foreground,
  height: prop_height,
  layout_x: prop_layout_x,
  layout_y: prop_layout_y,
  padding: prop_padding,
  offset_x,
  offset_y,
  overflow: prop_overflow,
  style: prop_style,
  tag,
  width: prop_width
}, _ref, layout_class_name, compute_style_as_layout_parent, use_computation_context_value) => {
  const {
    lengths: compute_lengths_as_layout_box_child,
    position: compute_position_style_as_layout_box_child
  } = (0, import_react7.useContext)(Box_child_context);
  const stack = (0, import_react7.useContext)(Stack_context);
  const [state] = (0, import_react7.useState)(create_state);
  if (_ref !== state.ref) {
    state.ref = _ref;
    state.set_node = (node) => {
      state.box.current = node;
      if (typeof _ref === "function") {
        _ref(node);
      } else if (_ref) {
        _ref.current = node;
      }
    };
  }
  if (prop_height !== state.height_prop) {
    state.height_prop = prop_height;
    const height3 = prepare_length(prop_height);
    if (!same_length(height3, state.height)) {
      state.height = height3;
    }
  }
  if (prop_width !== state.width_prop) {
    state.width_prop = prop_width;
    const width2 = prepare_length(prop_width);
    if (!same_length(width2, state.width)) {
      state.width = width2;
    }
  }
  const layout_x = prepare_layout(prop_layout_x);
  if (!same_layout(layout_x, state.layout_x)) {
    state.layout_x = layout_x;
  }
  const layout_y = prepare_layout(prop_layout_y);
  if (!same_layout(layout_y, state.layout_y)) {
    state.layout_y = layout_y;
  }
  const anchor_x = prepare_anchor(prop_anchor_x);
  if (!same_anchor(anchor_x, state.anchor_x)) {
    state.anchor_x = anchor_x;
  }
  const anchor_y = prepare_anchor(prop_anchor_y);
  if (!same_anchor(anchor_y, state.anchor_y)) {
    state.anchor_y = anchor_y;
  }
  if (!same_properties(prop_overflow, state.overflow)) {
    state.overflow = prop_overflow;
  }
  if (!same_properties(prop_style, state.prop_style)) {
    state.prop_style = prop_style;
  }
  if (prop_padding !== state.padding_prop) {
    state.padding_prop = prop_padding;
    state.padding = prepare_padding(prop_padding);
  }
  const { height: height2, width, overflow } = state;
  const Tag = prepare_tag(tag);
  const scrolls_x = Boolean(overflow) && overflow.overflowX === "auto";
  const scrolls_y = Boolean(overflow) && overflow.overflowY === "auto";
  const replaces_scrollbar = (scrolls_x || scrolls_y) && platform_scrollbar_thickness() > 0;
  if (class_name !== state.class_name || layout_class_name !== state.layout_class_name || replaces_scrollbar !== state.class_replaces_scrollbar) {
    state.class_name = class_name;
    state.layout_class_name = layout_class_name;
    state.class_replaces_scrollbar = replaces_scrollbar;
    state.className = join_classnames(layout_class_name, class_name, replaces_scrollbar && without_platform_scrollbar);
  }
  if (compute_lengths_as_layout_box_child !== state.lengths_compute || height2 !== state.lengths_height || width !== state.lengths_width) {
    state.lengths_compute = compute_lengths_as_layout_box_child;
    state.lengths_height = height2;
    state.lengths_width = width;
    state.lengths = compute_lengths_as_layout_box_child(height2, width);
  }
  const [
    height_style_as_layout_box_child,
    width_style_as_layout_box_child,
    context_transform
  ] = state.lengths;
  if (height2 !== state.contain_height || width !== state.contain_width || overflow !== state.contain_overflow) {
    state.contain_height = height2;
    state.contain_width = width;
    state.contain_overflow = overflow;
    state.contain = compute_contain(height2, width, overflow);
  }
  if (compute_style_as_layout_parent !== state.parent_compute || state.layout_x !== state.parent_layout_x || state.layout_y !== state.parent_layout_y) {
    state.parent_compute = compute_style_as_layout_parent;
    state.parent_layout_x = state.layout_x;
    state.parent_layout_y = state.layout_y;
    state.style_as_layout_parent = compute_style_as_layout_parent(state.layout_x, state.layout_y);
  }
  if (compute_position_style_as_layout_box_child !== state.position_compute || state.anchor_x !== state.position_anchor_x || state.anchor_y !== state.position_anchor_y || offset_x !== state.position_offset_x || offset_y !== state.position_offset_y || state.box.current !== state.position_node) {
    state.position_compute = compute_position_style_as_layout_box_child;
    state.position_anchor_x = state.anchor_x;
    state.position_anchor_y = state.anchor_y;
    state.position_offset_x = offset_x;
    state.position_offset_y = offset_y;
    state.position_node = state.box.current;
    state.position_style = compute_position_style_as_layout_box_child(state.anchor_x, state.anchor_y, offset_x, offset_y, state.box.current);
  }
  if (height_style_as_layout_box_child !== state.in_place_height || width_style_as_layout_box_child !== state.in_place_width || state.position_style !== state.in_place_position) {
    state.in_place_height = height_style_as_layout_box_child;
    state.in_place_width = width_style_as_layout_box_child;
    state.in_place_position = state.position_style;
    state.style_as_layout_box_child = combine_styles_as_layout_box_child(
      height_style_as_layout_box_child,
      width_style_as_layout_box_child,
      state.position_style
    );
  }
  if (overflow !== state.wrapped_overflow) {
    state.wrapped_overflow = overflow;
    state.is_wrapped = contains_overflow(overflow);
  }
  const { is_wrapped } = state;
  const style_in_place = is_wrapped ? overflow_box_style : state.style_as_layout_box_child;
  if (state.contain !== state.style_contain || overflow !== state.style_overflow || state.padding !== state.style_padding || state.style_as_layout_parent !== state.style_parent || style_in_place !== state.style_in_place || state.prop_style !== state.style_prop) {
    state.style_contain = state.contain;
    state.style_overflow = overflow;
    state.style_padding = state.padding;
    state.style_parent = state.style_as_layout_parent;
    state.style_in_place = style_in_place;
    state.style_prop = state.prop_style;
    state.style = combine_component_styles(
      state.contain,
      overflow,
      state.padding,
      state.style_as_layout_parent,
      style_in_place,
      state.prop_style
    );
  }
  if (use_computation_context_value !== state.child_compute || height2 !== state.child_height || width !== state.child_width) {
    state.child_compute = use_computation_context_value;
    state.child_height = height2;
    state.child_width = width;
    state.child_context_value = box_child_context_value(use_computation_context_value(height2, width), compute_position_style_for_layout_child);
  }
  if (prop_background !== state.background_prop) {
    state.background_prop = prop_background;
    state.background = prepare_relatives(prop_background);
  }
  if (prop_foreground !== state.foreground_prop) {
    state.foreground_prop = prop_foreground;
    state.foreground = prepare_relatives(prop_foreground);
  }
  (0, import_react7.useEffect)(
    () => {
      const node = state.box.current;
      if (state.stack && state.stack_node !== node) {
        state.stack.unregister();
        state.stack = null;
      }
      if (!node || !ascended?.length && !descended?.length) {
        if (state.stack) {
          state.stack.unregister();
          state.stack = null;
        }
        return;
      }
      if (!state.stack) {
        state.stack = stack.register(node);
        state.stack_node = node;
        state.stack_ascended = void 0;
        state.stack_descended = void 0;
      }
      if (ascended !== state.stack_ascended) {
        state.stack_ascended = ascended;
        state.stack.update_ascendants(ascended || []);
      }
      if (descended !== state.stack_descended) {
        state.stack_descended = descended;
        state.stack.update_descendants(descended || []);
      }
    },
    [ascended, descended, state.box.current]
  );
  (0, import_react7.useEffect)(
    () => () => {
      if (state.stack) {
        state.stack.unregister();
        state.stack = null;
      }
    },
    []
  );
  const content2 = /* @__PURE__ */ import_react7.default.createElement(Box_child_context.Provider, { value: state.child_context_value }, children);
  return context_transform(
    is_wrapped ? /* @__PURE__ */ import_react7.default.createElement("div", { className: overflow_wrapper, style: state.style_as_layout_box_child }, state.background, /* @__PURE__ */ import_react7.default.createElement(
      Tag,
      {
        ...element_props,
        className: state.className,
        ref: state.set_node,
        style: state.style
      },
      content2
    ), replaces_scrollbar ? /* @__PURE__ */ import_react7.default.createElement(Scrollbars, { box: state.box, x: scrolls_x, y: scrolls_y }) : null, state.foreground) : /* @__PURE__ */ import_react7.default.createElement(
      Tag,
      {
        ...element_props,
        className: state.className,
        ref: state.set_node,
        style: state.style
      },
      state.background,
      content2,
      state.foreground
    )
  );
};

// src/Box.jsx
var Box = (0, import_react8.forwardRef)(
  (props, ref) => render_layout_box(
    props,
    ref,
    box,
    compute_style_for_layout_y_parent,
    use_computation_y_context_value
  )
);

// src/Column.jsx
var import_react9 = require("react");
var Column = (0, import_react9.forwardRef)(
  (props, ref) => render_layout_box(
    props,
    ref,
    column,
    compute_style_for_layout_y_parent,
    use_computation_y_context_value
  )
);

// src/edges.js
var x = (n) => ({ left: n, right: n });
var y = (n) => ({ top: n, bottom: n });
var xy = (a) => (b) => ({ ...x(a), ...y(b) });
var edges = Object.assign(
  (n) => ({ top: n, bottom: n, left: n, right: n }),
  {
    x,
    xy,
    y
  }
);

// src/mount.jsx
var import_react12 = __toESM(require("react"), 1);
var ReactDOM = __toESM(require("react-dom/client"), 1);

// src/util/inject_style.js
var inject_style = (string) => {
  const style = document.createElement("style");
  style.textContent = string;
  document.head.append(style);
  return () => style.remove();
};

// src/Ui_Context.jsx
var import_react11 = __toESM(require("react"), 1);

// src/Row.jsx
var import_react10 = __toESM(require("react"), 1);
var row_height_fill_child_wrapper = define_class("row_height_fill_child_wrapper", `
	align-self: stretch;
`, {
  "& > *": `
		height: 100%;
	`
});
var row_height_grow_child_wrapper = define_class("row_height_grow_child_wrapper", `
	box-sizing: border-box;
	display: grid;
	grid-template-columns: 100%;
	grid-template-rows: minmax(max-content, 1fr);
`);
var compute_grow_height_row_child = (height2, width) => (child_height, child_width) => [
  null,
  null,
  (component) => /* @__PURE__ */ import_react10.default.createElement(
    "div",
    {
      className: row_height_grow_child_wrapper,
      style: {
        ...compute_height_style_for_layout_x_child(height2)(child_height),
        ...compute_width_style_for_layout_x_child(width)(child_width)
      }
    },
    component
  )
];
var wrap = (component, parent_width, child_width) => /* @__PURE__ */ import_react10.default.createElement(
  "div",
  {
    className: row_height_fill_child_wrapper,
    style: compute_width_style_for_layout_x_child(parent_width)(child_width)
  },
  component
);
var wrap_height_fill_child = (height2, width) => (child_height, child_width) => child_height.type === "fill" ? [
  compute_height_style_for_layout_x_child(height2)(child_height),
  null,
  (component) => wrap(component, width, child_width)
] : not_wrapped(height2, width)(child_height, child_width);
var not_wrapped = (height2, width) => (child_height, child_width) => [
  compute_height_style_for_layout_x_child(height2)(child_height),
  compute_width_style_for_layout_x_child(width)(child_width),
  identity
];
var use_computation_x_context_value = (height2, width) => {
  const compute = (height2.type === "grow" ? wrap_height_fill_child : not_wrapped)(height2, width);
  const compute_expand_height = compute_expand_height_row_child(height2, width);
  const compute_grow_height = compute_grow_height_row_child(height2, width);
  return (child_height, child_width) => (child_height.type === "expand" ? compute_expand_height : child_height.type === "grow" && child_height.value.factor > 0 ? compute_grow_height : compute)(child_height, child_width);
};
var Row = (0, import_react10.forwardRef)(
  (props, ref) => render_layout_box(
    props,
    ref,
    row,
    compute_style_for_layout_x_parent,
    use_computation_x_context_value
  )
);

// src/Ui_Context.jsx
var child_context_value = box_child_context_value(use_computation_x_context_value(fill, fill), compute_position_style_for_layout_child);
var Ui_Context = ({ children }) => /* @__PURE__ */ import_react11.default.createElement(Stack, null, /* @__PURE__ */ import_react11.default.createElement(Box_child_context.Provider, { value: child_context_value }, children));

// src/mount.jsx
var container_css = `
	display: flex;
	flex-direction: row;
	flex-wrap: nowrap;
	align-items: flex-start;
	justify-content: flex-start;
`;
var frame_css = `
	${container_css}
	box-sizing: border-box;
	width: 100%;
	height: 100%;
`;
var mount_frame = define_class("mount_frame", frame_css);
var viewport_mount_frame = define_class("viewport_mount_frame", `
	${frame_css}
	height: 100vh;
	height: 100svh;
`);
var body_rules = /* @__PURE__ */ new WeakMap();
var use_body_rule = (document2) => {
  let entry = body_rules.get(document2);
  if (!entry) {
    const element = document2.createElement("style");
    element.setAttribute("data-react-ui-body", "");
    element.textContent = "body { margin: 0; padding: 0; }";
    document2.head.prepend(element);
    entry = { count: 0, element };
    body_rules.set(document2, entry);
  }
  ++entry.count;
  return () => {
    if (--entry.count === 0) {
      entry.element.remove();
      body_rules.delete(document2);
    }
  };
};
var root_element = define_class("root_element", `
	${container_css}
	flex: 1 1 100%;
	min-width: 0;
	align-self: stretch;
`);
var create_mount = (createRoot2, frame_class_name, use_container = () => () => {
}) => (container) => (options) => (App) => {
  const root_node = container.getRootNode();
  install_style_sheet(root_node.nodeType === Node.DOCUMENT_NODE || root_node.nodeType === Node.DOCUMENT_FRAGMENT_NODE ? root_node : container.ownerDocument);
  const frame = container.ownerDocument.createElement("div");
  frame.className = frame_class_name;
  const root_element_node = container.ownerDocument.createElement("div");
  root_element_node.className = root_element;
  frame.appendChild(root_element_node);
  const root = createRoot2(root_element_node);
  const release_container = use_container(container);
  container.append(frame);
  return {
    render: (props) => root.render(/* @__PURE__ */ import_react12.default.createElement(Ui_Context, null, /* @__PURE__ */ import_react12.default.createElement(App, { ...props }))),
    unmount: () => {
      root.unmount();
      frame.remove();
      release_container();
    }
  };
};
var create_mount_to_element = ({ createRoot: createRoot2 }) => (element) => create_mount(createRoot2, mount_frame)(element);
var create_mount_to_body = ({ createRoot: createRoot2 }) => (options = {}) => create_mount(createRoot2, viewport_mount_frame, (body2) => use_body_rule(body2.ownerDocument))((options.document || document).body)(options);
var mount_to_element = create_mount_to_element({ createRoot: ReactDOM.createRoot });
var mount_to_body = create_mount_to_body({ createRoot: ReactDOM.createRoot });
var body_css = `
	${container_css}
	min-height: 100vh;
	margin: 0;
	padding: 0;
`;
var body_root_element_css = `
	${container_css}
	flex: 1 1 100%;
	align-self: stretch;
`;
var inject_body_style = () => inject_style(`body { ${body_css} }`);
var body = define_class("body", body_css);
var body_root_element = define_class("body_root_element", body_root_element_css);

// src/overflow.js
var overflow_exports = {};
__export(overflow_exports, {
  clip: () => clip,
  clip_x: () => clip_x,
  clip_y: () => clip_y,
  overscroll_contained: () => overscroll_contained,
  overscroll_default: () => overscroll_default,
  overscroll_disabled: () => overscroll_disabled,
  scroll: () => scroll,
  scroll_x: () => scroll_x,
  scroll_y: () => scroll_y,
  visible: () => visible
});
var overscroll_default = "auto";
var overscroll_disabled = "none";
var overscroll_contained = "contain";
var clip = { overflowX: "hidden", overflowY: "hidden" };
var clip_x = { overflowX: "clip", overflowY: "visible" };
var clip_y = { overflowX: "visible", overflowY: "clip" };
var scroll = ({
  overscroll: { x: overscroll_x = overscroll_default, y: overscroll_y = overscroll_default } = {}
} = {}) => ({
  overflowX: "auto",
  overflowY: "auto",
  overscrollBehaviorX: overscroll_x,
  overscrollBehaviorY: overscroll_y
});
var scroll_x = ({ overscroll = overscroll_default } = {}) => ({
  overflowX: "auto",
  overflowY: "hidden",
  overscrollBehaviorX: overscroll
});
var scroll_y = ({ overscroll = overscroll_default } = {}) => ({
  overflowX: "hidden",
  overflowY: "auto",
  overscrollBehaviorY: overscroll
});
var visible = { overflow: "visible" };
