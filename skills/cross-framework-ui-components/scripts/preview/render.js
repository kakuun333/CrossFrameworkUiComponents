const operators = {
  not: a => !a,
  and: (...args) => args.every(Boolean),
  or: (...args) => args.some(Boolean),
  eq: (a, b) => a === b,
  ne: (a, b) => a !== b,
  lt: (a, b) => a < b,
  lte: (a, b) => a <= b,
  gt: (a, b) => a > b,
  gte: (a, b) => a >= b,
  add: (...args) => args.reduce((a, b) => a + b),
  mul: (...args) => args.reduce((a, b) => a * b),
  sub: (a, b) => a - b,
  div: (a, b) => {
    if (!b) throw Error("Division by zero");
    return a / b;
  },
  min: Math.min,
  max: Math.max,
};

export function resolve(value, context) {
  if (!value || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(item => resolve(item, context));
  if (Object.hasOwn(value, "literal")) return value.literal;
  if (typeof value.ref === "string") {
    let result = context;
    for (const key of value.ref.split(".")) {
      if (result == null || !Object.hasOwn(result, key)) throw Error("Unresolved " + value.ref);
      result = result[key];
    }
    return result;
  }
  if (value.op === "if") {
    return resolve(value.args[resolve(value.args[0], context) ? 1 : 2], context);
  }
  if (typeof value.op === "string" && Array.isArray(value.args)) {
    return operators[value.op](...resolve(value.args, context));
  }
  return resolveFields(value, context);
}

export function resolveFields(fields, context) {
  return Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, resolve(value, context)]));
}

function merge(base, patch) {
  for (const [key, value] of Object.entries(patch)) {
    if (value && typeof value === "object" && !Array.isArray(value) &&
        base[key] && typeof base[key] === "object") {
      merge(base[key], value);
    } else {
      base[key] = value;
    }
  }
}

export function overrides(spec, context) {
  const { viewport_width: width, viewport_height: height } = context.environment;
  const matches = rule => width >= (rule.min_width ?? 0) && width <= (rule.max_width ?? Infinity) &&
    height >= (rule.min_height ?? 0) && height <= (rule.max_height ?? Infinity);
  const priority = (a, b) => a.priority - b.priority;
  const active = [
    ...spec.responsive.filter(matches).sort(priority),
    ...spec.variants.filter(rule => resolve(rule.when, context)).sort(priority),
  ];
  const patches = new Map();
  for (const rule of active) {
    for (const {target, ...fields} of rule.overrides) {
      if (!patches.has(target)) patches.set(target, {});
      merge(patches.get(target), resolveFields(fields, context));
    }
  }
  return patches;
}

const px = value => typeof value === "number" ? value + "px" : value;
const keyword = value => value?.replaceAll("_", "-");

function sides(value, keys) {
  if (typeof value !== "object") return px(value);
  return keys.map(key => px(value[key])).join(" ");
}

function position(css, layout, horizontal) {
  const anchor = horizontal ? layout.anchor_x : layout.anchor_y;
  const offset = (horizontal ? layout.offset_x : layout.offset_y) ?? 0;
  const start = horizontal ? "left" : "top";
  const end = horizontal ? "right" : "bottom";
  if (anchor === "end") css[end] = px(offset);
  else if (anchor === "center") css[start] = "calc(50% + " + px(offset) + ")";
  else css[start] = px(offset);
}

function appearance(node, parentMode) {
  const {layout: l = {}, style: s = {}} = node;
  const t = s.typography ?? {};
  const grid = l.mode === "grid" || l.mode === "overlay";
  const edges = ["top", "right", "bottom", "left"];
  const css = {
    display: node.visible === false ? "none" : grid ? "grid" : node.kind === "text" ? "block" : "flex",
    position: "relative",
    flexDirection: l.mode === "row" ? "row" : "column",
    alignItems: l.align, alignSelf: l.align_self, justifyContent: keyword(l.justify),
    flexWrap: l.wrap ? "wrap" : "nowrap", gap: px(l.gap),
    flexGrow: l.grow, flexShrink: l.shrink ?? 0,
    padding: sides(l.padding, edges), margin: sides(l.margin, edges),
    overflow: l.overflow, zIndex: l.z_index,
    backgroundColor: s.background_color, color: t.color ?? s.foreground_color,
    scale: s.scale,
    rotate: s.rotation_degrees == null ? undefined : s.rotation_degrees + "deg",
    transform: s.translate_y_fraction == null ? undefined : "translateY(" + 100 * s.translate_y_fraction + "%)",
    transformOrigin: s.transform_origin === "bottom_center" ? "center bottom"
      : s.transform_origin === "anchor" ? "var(--anchor-origin, center)" : undefined,
    borderRadius: sides(s.corner_radius, ["top_left", "top_right", "bottom_right", "bottom_left"]),
    borderStyle: s.border_width ? "solid" : "none",
    borderWidth: px(s.border_width), borderColor: s.border_color,
    opacity: s.opacity, cursor: keyword(s.cursor),
    fontFamily: t.font_family && t.font_family + ", system-ui, sans-serif",
    fontSize: px(t.font_size), fontWeight: t.font_weight, lineHeight: px(t.line_height),
    letterSpacing: px(t.letter_spacing), textAlign: t.horizontal_align,
    whiteSpace: t.wrap === false ? "nowrap" : "normal", textOverflow: t.overflow,
  };
  if (t.overflow && t.overflow !== "visible") css.overflow = "hidden";
  for (const axis of ["width", "height"]) {
    css[axis] = l[axis] === "fill" ? "100%" : px(l[axis]);
    css["min-" + axis] = px(l["min_" + axis]);
    css["max-" + axis] = px(l["max_" + axis]);
  }
  if (l.mode === "grid") {
    css.gridTemplateColumns = "repeat(" + (l.grid_columns ?? 1) + ", 1fr)";
    if (l.grid_rows) css.gridTemplateRows = "repeat(" + l.grid_rows + ", 1fr)";
  }
  if (parentMode === "grid") {
    css.gridColumn = (l.grid_column == null ? "auto" : l.grid_column + 1) + " / span " + (l.column_span ?? 1);
    css.gridRow = (l.grid_row == null ? "auto" : l.grid_row + 1) + " / span " + (l.row_span ?? 1);
  }
  if (parentMode === "overlay") css.gridArea = "1 / 1";
  if (l.position === "absolute" || parentMode === "absolute") {
    css.position = "absolute";
    position(css, l, true);
    position(css, l, false);
    css.translate = [l.anchor_x, l.anchor_y].map(a => a === "center" ? "-50%" : "0").join(" ");
  } else {
    css.left = px(l.offset_x);
    css.top = px(l.offset_y);
  }
  if (s.shadow) {
    const {offset_x, offset_y, blur_radius, spread_radius = 0, color} = s.shadow;
    css.boxShadow = [offset_x, offset_y, blur_radius, spread_radius, color].map(px).join(" ");
  }
  return css;
}

const animated = {offset_x: "left", offset_y: "top", corner_radius: "border-radius",
  translate_y_fraction: "transform",
  rotation_degrees: "rotate",
  foreground_color: "color", shadow: "box-shadow"};
export const curves = {
  // Default Effects, stiffness 1600, unit mass and critical damping.
  expressive_effects: "linear(0, 0.04148, 0.13524, 0.24953, 0.36607, 0.47507, 0.57191, 0.65507, 0.7248, 0.7822, 0.8288, 0.86621, 0.89597, 0.91947, 0.93789, 0.95227, 0.96343, 0.97205, 0.9787, 0.9838, 0.9877, 0.99069, 0.99296, 0.99468, 0.99599, 1)",
  standard_accelerate: "cubic-bezier(0.3, 0, 1, 1)",
  standard_decelerate: "cubic-bezier(0, 0, 0, 1)",
  // Unit-mass fast springs sampled at 8ms, with exact resting endpoints.
  expressive_fast_spatial: "linear(0, 0.02333, 0.08472, 0.17238, 0.27615, 0.38755, 0.49981, 0.60771, 0.70747, 0.79656, 0.87356, 0.93789, 0.98969, 1.02964, 1.05877, 1.07834, 1.08977, 1.09446, 1.09383, 1.08916, 1.08161, 1.07222, 1.06184, 1.05116, 1.04074, 1.03098, 1.02215, 1.01444, 1.00791, 1.00259, 0.99841, 0.9953, 0.99314, 0.9918, 0.99114, 0.99104, 0.99136, 0.99199, 0.99282, 0.99378, 1)",
  expressive_fast_effects: "linear(0, 0.08813, 0.2592, 0.43528, 0.58653, 0.7056, 0.79463, 0.85896, 0.90433, 0.93575, 0.9572, 0.97169, 0.98138, 0.98782, 0.99207, 0.99485, 0.99667, 0.99786, 0.99862, 0.99912, 1)",
  // Unit mass, stiffness 380, damping ratio 0.8. Sample the first 400ms at 16ms intervals.
  expressive_spatial: "linear(0, 0.0411, 0.139, 0.2638, 0.3955, 0.5214, 0.6341, 0.7304, 0.8093, 0.8717, 0.9194, 0.9544, 0.9792, 0.9958, 1.0062, 1.012, 1.0146, 1.0151, 1.0143, 1.0127, 1.0107, 1.0087, 1.0069, 1.0052, 1.0038, 1)",
  emphasized_decelerate: "cubic-bezier(0.05, 0.7, 0.1, 1)",
  emphasized_accelerate: "cubic-bezier(0.3, 0, 0.8, 0.15)",
};

function drawPolyline(element, style, transitions) {
  const ns = "http://www.w3.org/2000/svg";
  let path = element.firstElementChild?.firstElementChild;
  if (!path) {
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("width", "100%");
    svg.setAttribute("height", "100%");
    path = document.createElementNS(ns, "path");
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "currentColor");
    svg.append(path);
    element.append(svg);
  }
  path.style.transition = transitions.join(", ");
  path.style.strokeWidth = style.stroke_width;
  path.setAttribute("d", "M" + style.points.map(pair => pair.join(" ")).join(" L"));
}

// Follow forwarded properties back to the YAML file that supplied the path.
function assetOwner(instance, binding) {
  while (instance.parent && binding?.ref?.startsWith("properties.")) {
    const key = binding.ref.slice("properties.".length);
    const supplied = instance.source.component_properties;
    if (!supplied || !Object.hasOwn(supplied, key)) break;
    binding = supplied[key];
    instance = instance.parent;
  }
  return instance.spec.component.name;
}

export function assetUrl(instance, binding, asset) {
  return instance.images
    ? instance.images[asset] ?? "data:,"
    : "/images/" + assetOwner(instance, binding) + "/" + encodeURIComponent(asset);
}

export function paint(element, raw, instance, parentMode) {
  const {children, component_events, component_properties, ...fields} = raw;
  const node = resolveFields(fields, instance.context);
  merge(node, instance.patches.get(node.id) ?? {});
  const css = appearance(node, parentMode);
  const transitions = [];
  const strokes = [];
  for (const animation of instance.spec.animations) {
    if (animation.target !== node.id) continue;
    if (animation.respect_reduced_motion && instance.context.environment.prefers_reduced_motion) continue;
    if (animation.when != null && !resolve(animation.when, instance.context)) continue;
    if (animation.from != null && !resolve(animation.from, instance.previous ?? instance.context)) continue;
    for (const path of animation.properties) {
      const key = path.split(".").at(-1);
      const stroke = key === "points" || key === "stroke_width";
      const property = key === "points" ? "d" : animated[key] ?? keyword(key);
      (stroke ? strokes : transitions).push([property, animation.duration_ms + "ms",
        curves[animation.easing] ?? keyword(animation.easing), (animation.delay_ms ?? 0) + "ms"].join(" "));
    }
  }
  css.transition = transitions.join(", ");
  // Reuse DOM elements across interactions to retain focus and CSS transitions.
  element.style.cssText = "";
  for (const [key, value] of Object.entries(css)) {
    if (value != null) element.style[key] = value;
  }
  const access = node.accessibility ?? {};
  if (raw === instance.spec.structure) Object.assign(access, resolveFields(instance.spec.accessibility, instance.context));
  if (access.focusable && node.enabled !== false) element.tabIndex = access.tab_index ?? 0;
  else element.removeAttribute("tabindex");
  if (access.role) element.setAttribute("role", access.role === "image" ? "img" : access.role);
  if (access.name != null) element.setAttribute("aria-label", access.name);
  if (access.description != null) element.setAttribute("aria-description", access.description);
  if (access.role === "checkbox" && access.value === "mixed") access.checked = "mixed";
  if (access.hidden && node.enabled === false) element.style.pointerEvents = "none";
  for (const key of ["checked", "hidden", "disabled"]) {
    if (key === "checked" && access.role === "button") {
      if (access.checked == null) element.removeAttribute("aria-pressed");
      else element.setAttribute("aria-pressed", access.checked);
      continue;
    }
    if (access[key] != null) element.setAttribute("aria-" + key, access[key]);
  }
  if (node.kind === "text") element.textContent = node.text;
  if (node.kind === "polyline") drawPolyline(element, node.style, strokes);
  if (node.kind === "input") {
    // Only suppress the native ring when the contract paints its own focus state.
    if (document.activeElement === element && instance.patches.get(node.id)?.style?.border_color) {
      element.style.outline = "none";
    }
    element.type = node.input.type;
    if (element.value !== node.input.value) element.value = node.input.value;
    element.placeholder = node.input.placeholder ?? "";
    element.readOnly = !!node.input.read_only;
    element.disabled = node.enabled === false;
  }
  if (node.kind === "slot" && !element.childElementCount) element.textContent = "〈" + node.slot + "〉";
  if (node.kind === "image" || node.kind === "icon") {
    const url = assetUrl(instance, raw.asset, node.asset);
    if (node.kind === "icon") {
      if (!access.role) element.setAttribute("role", "img");
      const fit = {stretch: "100% 100%", center: "auto"}[node.style?.background_fit]
        ?? node.style?.background_fit ?? "contain";
      const layer = `url(${JSON.stringify(url)}) center / ${fit} no-repeat`;
      if (node.style?.foreground_color) {
        element.style.mask = layer;
        element.style.backgroundColor = node.style.foreground_color;
      } else {
        element.style.background = layer + " " + (node.style?.background_color ?? "transparent");
      }
      return node;
    }
    element.alt = access.name ?? "";
    element.onerror = () => { element.alt = "Image unavailable: " + node.asset; };
    element.style.objectFit = {stretch: "fill", center: "none"}[node.style?.background_fit]
      ?? node.style?.background_fit ?? "contain";
    if (element.getAttribute("src") !== url) element.src = url;
    else if (element.complete && !element.naturalWidth) element.onerror();
  }
  return node;
}
