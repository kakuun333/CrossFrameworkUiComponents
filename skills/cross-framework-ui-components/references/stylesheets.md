# Shared styles

Declare shared styles with `stylesheets`. The [complete example](../assets/styles/example/component.yaml) is a button with a themeable label and surface. The following snippets show the relevant fields.

```yaml
schema_version: "1.3.0"
stylesheets: [../stylesheet.yaml]
theme: ../themes/light.yaml
structure:
  id: button
  kind: container
  classes: [button_primary]
  layout: { min_width: 88 }
  style: { opacity: 1 }
```

Run these commands from the skill directory. Omit `--resolve` to validate without printing the expanded contract.

```shell
python scripts/validate_spec.py assets/styles/example/component.yaml --resolve
python scripts/validate_spec.py assets/styles/example/component.yaml --theme assets/styles/themes/dark.yaml --resolve
```

The first command gives the surface `#6750A4`. The second gives it `#D0BCFF`. The output contains the expanded component as JSON. It retains public properties, instance bindings, event forwarding, local tokens, responsive rules, variants, animations and tests. Copy the results into your native generation workflow. Relative asset paths in the output still use the component directory. The CLI never changes source files.

## Files and names

For a [project library](project-library.md), import both `"@/styles/stylesheet.yaml"` and `"@project/styles/stylesheet.yaml"` to extend standard classes. The project light and dark palettes apply to controls importing the standard sheet.

- Resolve stylesheet and default theme paths from the component directory. Resolve the token file from the stylesheet directory. Use relative YAML paths. CLI arguments use the caller's working directory.
- Each stylesheet exports classes into one shared namespace. Load the same token file only once, even when referenced by several sheets. Separate files cannot define the same name in the same namespace. A class can extend a class from another loaded sheet.
- Class names, token names and state identifiers use snake_case. Use only explicit node classes. A parent node does not pass its classes to its children.
- Keep local `tokens` and `{ ref: tokens.name }` bindings in the component. Use `$name` in sheets, token files and themes. Component color tokens and color property defaults also accept a shared `$name`. A reference occupies the whole value.

Import `stylesheets: ["@/styles/stylesheet.yaml"]` for the standard Material 3 palette. The `@/` prefix resolves from the skill assets directory for both sheets and themes. Use `$color_surface` for the window, `$color_surface_container_low` for a Card and `$color_surface_container_highest` for filled fields. Pair `$color_primary` with `$color_on_primary` and `$color_error` with `$color_on_error`. Render an outlined editor on a transparent background. Its `input.outline_label` identifies the sibling label whose bounds interrupt the top border when floating.

## Tokens and themes

[Token files](../assets/tokens.schema.json) declare typed defaults. A `duration` is a nonnegative integer in milliseconds. A `length` is a nonnegative number in logical pixels. Other types are `color`, `asset`, `string`, `number` and `boolean`. Use `number` for opacity and font weight. Colors use sRGB hex with optional trailing alpha.

```yaml
version: "1.0"
tokens:
  accent: { type: color, value: "#6750A4" }
  color_primary: { type: color, value: $accent }
  radius_medium: { type: length, value: 10 }
  duration_fast: { type: duration, value: 100 }
```

A [theme](../assets/theme.schema.json) replaces values of known tokens before aliases resolve. The selected theme replaces the default theme and inherits omitted values from the token file. Aliases must have matching types and cannot form cycles.

```yaml
name: Dark
tokens:
  accent: "#D0BCFF"
```

## Classes and priority

A [stylesheet](../assets/stylesheet.schema.json) may declare one token file. Put layout and paint fields in `layout` and `style` or write individual fields directly. Keep inline component fields in their regular DSL sections.

```yaml
version: "1.0"
tokens: tokens.yaml
styles:
  button_base:
    height: 40
    border_radius: $radius_medium
    padding_horizontal: 16
    states:
      disabled: { opacity: 0.5 }
  button_primary:
    extends: button_base
    background_color: $color_primary
    states:
      pressed: { opacity: 0.85 }
    transitions:
      background_color: { duration: $duration_fast, easing: ease_out }
```

| Shorthand | Expanded field |
| --- | --- |
| `border_radius` | `style.corner_radius` |
| `font_size` | `style.typography.font_size` |
| `text_color` | `style.typography.color` |
| `padding_horizontal`, `padding_vertical` | Horizontal and vertical sides of `layout.padding`. The omitted axis defaults to zero. |
| `transparent` in a color field | `#00000000` |

Apply these steps in order.

1. Resolve each class's single `extends` parent, then its own declarations. Reject inheritance cycles.
2. Merge classes on each node from left to right. Later values win. Merge nested maps by field and replace expressions as complete values.
3. Apply inline `layout` and `style`. Framework defaults fill unspecified fields subject to the [paint contract](design-tokens.md).
4. Apply responsive rules and then variants in ascending priority, preserving declaration order on ties. A class state matching a named variant keeps its condition and priority and replaces only the specified fields on its target. Otherwise it requires one matching boolean private state or public property. Generated priorities are 10 for hovered, 20 for pressed, 30 for focused, 40 for disabled and 0 for other names. Declare explicit variants for other priorities or compound conditions.
5. Apply optional consumer overrides last. The compiler appends an unconditional variant above all existing priorities. Pass `--overrides file.yaml` with a map of existing node IDs to canonical `layout` or `style` patches.

```yaml
button:
  style: { corner_radius: 12 }
caption:
  style:
    typography: { font_weight: 700 }
```

Transitions compile to `animations` using the resolved property path. Set `duration`, `easing` and optionally `respect_reduced_motion` (defaults to true). Explicit component animations win for the same target and property. Use an explicit property path such as `layout.padding.left` for an individual side.

## Native implementation

Resolve each requested theme once per component. Preserve each theme's resolved values when mapping them to CSS variables in React, a Slint global, WinUI theme resources or a ReactRoblox theme table. Keep interactions and accessibility in the component. If runtime switching is required, generate all selected theme values and bind them to the host's theme choice. A single resolved contract represents one theme.
