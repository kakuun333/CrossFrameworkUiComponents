# Component Specification

## Scope and version

The YAML DSL describes a reusable UI component independently of any host framework. Set `schema_version: "1.3.0"` and validate against `assets/component.schema.json`.

Use snake_case for keys and identifiers, PascalCase for component names, and semantic versioning for component versions. The component specification may live anywhere in a project. Resolve relative asset paths from the contract declaring the value. For shared images, resolve the `@/` prefix from the skill's `assets/` directory. For example, `@/icons/no-image.svg` refers to `assets/icons/no-image.svg`. Bundle referenced assets with native implementations.

## Sections

| Section | Contract |
| --- | --- |
| `schema_version` | Version of the common DSL. |
| `component` | Identity, component version, purpose and optional classification. |
| `tokens` | Typed local design values. |
| `stylesheets` | Optional relative paths to shared classes. |
| `theme` | Optional default theme path. Requires `stylesheets`. |
| `properties` | Typed public inputs, default literals, and required inputs. |
| `slots` | Named insertion points and their child cardinality. |
| `state` | Typed private mutable state and initial values. |
| `events` | Public events and typed payloads. |
| `structure` | Recursive node tree containing layout, paint and content. |
| `variants` | Conditional overrides of identified existing nodes. |
| `behavior` | Normalized input, state transitions and emitted events. |
| `animations` | Optional changes of resolved visual properties over time. |
| `responsive` | Conditional visual overrides based on viewport dimensions. |
| `accessibility` | Root semantic accessibility contract. |
| `acceptance` | Platform-independent behavioral and visual acceptance scenarios. |

Except for `stylesheets` and `theme`, all sections are required, including empty lists/maps where appropriate. This keeps ownership and omission intentional. Do not place native identifiers or native framework code in the DSL.

## Value system

Properties, state fields and event payload fields support boolean, integer, number, string, enum, color, length, asset, array and object. Enum values are declared with `enum_values`. Public properties marked required must be supplied by the consumer. Otherwise use the specified default, if present. Color defaults and local color token values can reference a [shared color](stylesheets.md) such as `$color_primary`. State always has an initial literal. Null is not a declared field type in this version.

Use the following value forms:

```yaml
width: 52
background_color: "#E6E0E9"
visible:
  ref: properties.enabled
offset_x:
  op: if
  args:
    - ref: properties.checked
    - 24
    - 8
```

References use `properties.<name>`, `state.<name>`, `tokens.<name>`, `event.<name>`, or `environment.<name>`. Further dotted segments address fields of structured objects. Environment names are `viewport_width`, `viewport_height`, `prefers_reduced_motion`, and `direction` (ltr or rtl). Event references are permitted within interaction expressions only; adapters map available normalized event data. An array or object literal used inside an expression must have the explicit form `{ literal: [...] }` or `{ literal: {...} }`. Do not interpolate arbitrary code or execute reference strings.

### Portable operators

| Operator | Operands | Result |
| --- | --- | --- |
| `not` | One boolean | Negation |
| `and`, `or` | Two or more booleans | Boolean conjunction/disjunction |
| `eq`, `ne` | Two comparable values | Equality/inequality |
| `lt`, `lte`, `gt`, `gte` | Two comparable ordered values | Comparison |
| `add`, `mul`, `min`, `max` | Two or more numbers | Arithmetic |
| `sub`, `div` | Two numbers | Difference/quotient |
| `if` | Boolean condition, true value, false value | Selected branch |

Evaluate without side effects. Preserve operand order, do not coerce incompatible types, and treat division by zero or unresolved references as invalid. Each expression must eventually resolve to the expected type of its destination.

## Node structure

Use stable unique snake_case node IDs. Node kinds identify a portable primitive, not a native class:

- `container`: hosts children and paints a surface.
- `text`: requires a text value.
- `image` and `icon`: require an asset. Resolve paths relative to the component that supplied the value. Use `style.background_fit` for centered image fitting. `contain` preserves the whole image, `cover` crops to fill, `stretch` scales both axes independently, and `center` retains intrinsic size. Map the accessible name to alternative text. See the [Image contract](../assets/components/media/image/component.yaml).
- `slot`: references a declared named slot. Validate consumer-supplied child cardinality.
- For monochrome `icon` nodes, apply `style.foreground_color` through the asset's alpha mask when supplied. Preserve the original colors when omitted.
- `input`: requires an input contract defining its semantic input type and value. Use the native editor for text, selection and focus. See the [TextField contract](../assets/components/inputs/text-field/component.yaml).
- `polyline` draws an open line through `style.points` in local logical pixels. Supply at least two `[x, y]` pairs, `style.foreground_color` and `style.stroke_width`. Use flat ends and miter joins. Keep the vertex count fixed across overrides so corresponding coordinates can interpolate. Repeat a vertex to collapse a segment. See the [Checkbox contract](../assets/components/inputs/checkbox/component.yaml).
- `component`: references a reusable contract. Bind its public inputs with `component_properties` and forward its events with `component_events`. Search the [configured project](project-library.md) before the standard registry. Without a configuration, start with the standard library. See [Component library](component-library.md).
- `separator`: a decorative divider.

Resolve each node's layout, style, visibility, enabled state and accessibility. An omitted optional field does not request a framework-specific visual embellishment. Keep children in declaration order for equal stacking order.

## Forwarding child events

Each instance has its own ID, property bindings and event routes. For example, a parent declares a boolean property `sms_enabled` and an event `sms_enabled_changed` with a required boolean field `enabled`. Use this child in its structure:

```yaml
id: sms_switch
kind: component
component: Switch
component_properties:
  accessible_name: SMS
  checked: { ref: properties.sms_enabled }
component_events:
  checked_changed:
    event: sms_enabled_changed
    payload: { enabled: checked }
```

Each key in `component_events` names a public child event. Each binding names one declared parent event and maps parent payload keys to child payload keys. Use `payload: {}` to send no fields. Copy only mapped fields, omitting absent optional values. Each required destination needs a required source. Field types follow the same compatibility rules as property references, including enum subsets. Forward the proposed value directly, even when it differs from the current property. See [Behavior](behavior.md) for listener lifetime.

## Resolution order

First expand any `classes` on nodes using [Stylesheets](stylesheets.md). Preserve instance properties and event bindings during expansion.

1. Load validated property/default values, private state, local tokens, and environment.
2. Resolve bindings on the base structure.
3. Apply matching responsive overrides, ascending priority.
4. Apply matching conditional variants, ascending priority.
5. Resolve all resulting fields; merge nested layout/style/accessibility objects by key. Replace complete scalar or expression values as a whole (do not merge expression internals). Priority ties retain declaration order.
6. Render the resolved structure. Apply presentation-only animations on changed properties without delaying state or events.

### Conditional transitions

`style.rotation_degrees` rotates a node clockwise around its transform origin in degrees. Preserve its layout box. Use `expressive_effects` for the Material 3 Default Effects spring with unit mass, stiffness 1600 and damping ratio 1. Sample over 200ms in 8ms intervals on the web, or use a critically damped native spring with a 157ms natural period.

`style.translate_y_fraction` moves a painted node and its hit area by a multiple of its own height. A value of `-0.5` moves the surface up half its height without changing flow or anchor placement. Map `standard_accelerate` to cubic-bezier(0.3, 0, 1, 1) and `standard_decelerate` to cubic-bezier(0, 0, 0, 1).

On each change, evaluate `from` against the previous state and `when` against the destination. An omitted condition matches any state. Use the last matching transition for each target property. Render the initial state immediately. When no transition matches, or when reduced motion suppresses it, skip both the delay and the animation. A change during an animation starts from the current visual value.

`style.scale` scales the node and its contents without changing layout. The default `style.transform_origin` is `center`. Set it to `bottom_center` to keep the midpoint of the bottom edge fixed, as in the Slider value indicator.

For `transform_origin: anchor`, use the trigger bounds and the destination surface bounds before scaling. On each axis, clamp both trigger edges to the surface interval and average them. Subtract the surface start for a local origin. Recompute when the trigger or placement moves. With no anchor, use the center. This follows [AndroidX menu placement](https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/Menu.kt#L2188-L2214).

The two fast curves use the [Material 3 Expressive motion tokens](https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/ExpressiveMotionTokens.kt) and unit mass. Web adapters sample the step response at 8ms intervals, starting at rest, and set the final sample to 1. Stretch the time axis proportionally for other durations. Native springs can settle naturally and retain velocity on reversal.

| Easing | Stiffness | Damping ratio | Sample duration | Use |
| --- | ---: | ---: | ---: | --- |
| `expressive_fast_spatial` | 800 | 0.6 | 320ms | Scale and geometry with modest overshoot |
| `expressive_fast_effects` | 3800 | 1 | 160ms | Opacity and color without overshoot |

Use `expressive_spatial` for the Material 3 default spatial spring. At 400ms, use unit mass, stiffness 380 and damping ratio 0.8, or sample that response over 400ms and end at 1. Scale the time axis proportionally for other durations. Clamp opacity and color progress to [0, 1]. Skip motion when `respect_reduced_motion` is true and the system requests reduced motion.

Use cubic Bézier curves `(0.05, 0.7, 0.1, 1)` for `emphasized_decelerate` and `(0.3, 0, 0.8, 0.15)` for `emphasized_accelerate`. The Checkbox uses these for a 350ms entry and a 150ms exit. Its mark morphs between checked and mixed, then holds the outgoing shape for the 50ms fade before resetting.

Conditions are evaluated against the canonical context, not the previously painted node. A variant modifies existing targets; it does not insert new nodes. A missing viewport bound is unbounded; specified bounds are inclusive.

## Intentional limitations

The DSL provides a portable recursive tree, basic layout primitives, a restricted expression language and normalized triggers/actions. Extended drawing primitives, arbitrary native APIs, complex data-driven repetition, rich text runs and arbitrary procedural effects are outside its scope.
