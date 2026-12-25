# Design Tokens and Visual Semantics

For shared typed tokens, aliases, themes and node classes, see [Stylesheets](stylesheets.md). Local tokens remain scoped to one component.

## Units and values

- Use logical pixels for sizes, spacing, offsets, radii and geometric tolerances. They are not raw hardware pixels. Use one equivalent logical viewport and explicit scale when comparing frameworks.
- Use milliseconds for time. Use an opacity fraction between 0 and 1.
- Colors use sRGB `#RRGGBB` or `#RRGGBBAA`; the last two digits are alpha. Convert accurately to native color representations without swapping channel order.
- Declare local tokens once and reference them using `{ ref: tokens.<name> }`. Tokens are typed literals, not runtime expressions.
- Prefer the same actual font and supplied graphical assets across platforms. Report substitution, missing assets, unsupported glyphs and font rasterization differences.

## Layout contract

Dimensions accept explicit logical pixels, `auto` (intrinsic content size), `fill` (available parent content space) or expressions of the corresponding type. Apply minimum and maximum constraints. Do not confuse relative positions with percentage sizes.

- `row` and `column`: layout direct children along horizontal and vertical axes. Gap is the spacing between adjacent children. Respect justify, align, margins and padding.
- `overlay`: place children in the same parent content area, aligned using their alignment and placement rules.
- `grid`: use equal-sized cells in the declared rows/columns, with zero-based indexes and optional spans.
- `absolute`: locate direct children independently of the normal flow. Independently, an individual child can use `position: absolute` to leave its parent's flow.

Resolve `start`/`end` according to the relevant axis and logical text direction where applicable. Absolute placement uses the child's matching edge and the parent's content-area edge: start offsets are positive inward, end offsets are positive inward from the end edge, and center offsets are signed from the center. A node's declared width and height are its outer border-box dimensions; its border and padding do not enlarge that box. Treat unsupported alignment, wrapping or scroll layouts as deviations rather than substituting a different geometry unnoticed.

## Paint contract

Use explicit colors, borders, radii, opacity, shadows, text styling, background fit and clipping when supplied. Unspecified border, background and shadow must not acquire arbitrary theme decorations. Interpret typography size and line height in logical pixels; convert native font-weight representations consistently.

Map image fitting and rounded clipping to the closest equivalent behavior, verify the actual result, and report platform restrictions (for example, unsupported per-corner radii or shadow spread).

## Responsive and visual variants

Resolve responsive overrides before state-driven variants. The component uses its declared design tokens by default; responsive or state overrides alter only explicitly addressed fields. Keep conditional appearance separate from public API/state ownership.

The same visual specification establishes a consistent target, not a claim of universal pixel-identical rendering. Font rasterization, anti-aliasing, scale and framework-native compositing may differ. Compare actual logical geometry and color values, plus screenshots where available.
