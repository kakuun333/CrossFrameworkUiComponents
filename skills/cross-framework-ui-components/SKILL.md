---
name: cross-framework-ui-components
description: Build, trace and verify native CFUC components from portable YAML, including existing Slint controls, wrappers, theme overrides and interaction regressions. Use for project libraries, contracts, registries, composition, layout, state, events, motion and accessibility in Slint, Godot Engine (GDScript or GDExtension C++), ReactRoblox, React, WinUI 3 or another explicitly supported UI framework.
---

# Cross-Framework UI Components

Use the directory containing this file as the skill root. Resolve `assets/`, `references/` and `scripts/` here. Run the commands below from this directory with Python 3.10+ and the dependencies in `scripts/requirements.txt`. Use absolute paths for contracts in the destination project.

Follow the YAML contract for component behavior and appearance. Use the target framework adapter to map the contract to native code.

## Project and standard libraries

- Check the destination for the nearest ancestor `cfuc-ui-project.yaml`. Follow [Project libraries](references/project-library.md) when present or when setting up a project. Search the configured component registry first, then the standard registry. Keep project files in the destination. Use `@project/styles/`, `@project/themes/` and `@project/icons/` for configured paths. The `@/` prefix always identifies skill assets.
- For project maintenance, run `python scripts/generate_registry.py --project /path/to/project` then `python scripts/validate_library.py --project /path/to/project`. Pass the same project to validation and preview when the source lives elsewhere, including when expanding a bundled dependency for that project.

- Use `assets/components/` as the standard component library. Find contracts by public name in `assets/components/registry.yaml`. Reuse the same contracts in native implementations, previews and examples.
- Use `assets/icons/` as the standard icon library. Match the requested meaning to an existing SVG, reference its exact path (for example `@/icons/home.svg`) and package that asset with the native implementation. Honor explicitly supplied assets.

## Choose the task

- For an existing Slint control, start with the [Slint adapter](references/frameworks/slint.md) and its actual callers. For an explanation or component tree, trace the relevant sources without changing them. For implementation or contract review, follow the native workflow below. Resolve the affected contract and theme, and keep host-only changes in the destination. Regenerate a registry only when its sources or index need updating.
- For library maintenance, follow [Component library](references/component-library.md). Regenerate the registry after editing bundled contracts with `python scripts/generate_registry.py` and verify it with `python scripts/validate_library.py`.
- For contract authoring, start with [the template](assets/component.template.yaml), [DSL rules](references/specification.md) and [design tokens](references/design-tokens.md). Check an existing contract with `python scripts/validate_spec.py /path/to/component.yaml`.
- For shared styles, read [Stylesheets](references/stylesheets.md). Expand a styled contract with `python scripts/validate_spec.py path/to/component.yaml --resolve`. Pass `--theme path/to/theme.yaml` for a selected theme and `--overrides path/to/overrides.yaml` for instance styles. Use the resulting contract for each adapter. Keep YAML resolution out of native runtimes.
- For native implementation or review, use the workflow below.
- For live browser previews, run `python scripts/preview.py assets/examples/notification-settings/component.yaml` or supply a component path. See [Preview and verification](references/validation.md#live-preview) for options.

## Native implementation

1. Identify the requested component, target framework, and destination project. Inspect the project's existing structure, dependencies, API conventions and build/test commands. Do not invent import paths or assume framework versions.
2. Honor an explicit user contract. Otherwise follow the registry order above. Without a project configuration, check the standard registry first, then local extensions. For new controls, start from `assets/component.template.yaml`. Follow `references/component-library.md` for discovery, composition and registry maintenance. Load only selected contracts and their dependencies. Read `references/specification.md` and `references/design-tokens.md` before authoring or changing a contract.
3. Validate the YAML using `assets/component.schema.json` and the semantic validator. From the skill directory, run `python scripts/validate_spec.py path/to/component.yaml`. Report unavailable validation rather than claiming success.
4. Read the guides listed for the selected target below and `references/behavior.md` for interactive components. For multiple targets, resolve the same specification once, then apply the corresponding guides separately for each target.
5. Reuse compatible native implementations. Generate each missing component once per target and compose instances through public properties, slots and events. Keep application-specific customizations in the destination project. Do not implement business logic, add unrequested visual effects, or expose framework-specific concepts in the common specification.
6. Run applicable build, behavior, accessibility, and visual checks according to `references/validation.md`. Fix discovered differences in the implementation; do not alter the common specification merely to mask a platform limitation.
7. Deliver the native code, any requested specification changes, a minimal usage example, and an honest validation report. Distinguish successfully executed tests, static checks, unexecuted tests, and known platform deviations.

## Framework adapters

| Target | Read |
| --- | --- |
| Godot Engine (GDScript) | [Godot](references/frameworks/godot/godot.md) and [GDScript](references/frameworks/godot/gdscript.md) |
| Godot Engine (GDExtension C++) | [Godot](references/frameworks/godot/godot.md) and [GDExtension C++](references/frameworks/godot/gdextension-cpp.md) |
| Slint | [Slint adapter](references/frameworks/slint.md) covers ownership, focus, scrolling, overlays, animation and native verification. For C++ bindings and builds, follow the destination's Slint C++ guide when available. |
| ReactRoblox | `references/frameworks/react-roblox.md` |
| React (web) | `references/frameworks/react.md` |
| WinUI 3 | `references/frameworks/winui3.md` |

Read only the guides for the requested target. For Godot, follow the requested language or the destination project's existing implementation. If the language is unclear, establish the target before choosing a language guide.

For development-time native API generation, see [Native sync](references/native-sync.md). The bundled generator targets Godot GDExtension C++ only. Prefer a compatible project integration over generating duplicate classes. Review a dry run before creating new output. Keep project conventions and specializations in the destination. Generated bindings still require a native implementation and native tests.

For other frameworks, use the same portable contract but first establish an explicit mapping and verify the required framework APIs. Report which adapters have actually been tested.

## Contract rules

- Keep the canonical YAML framework-neutral and use snake_case identifiers and PascalCase component names.
- Preserve public properties, typed events, content slots, ownership of state, and all acceptance conditions. Map native public API naming to the host project's conventions rather than rewriting the common contract.
- Wire each `component_events` binding on its own child instance. Forward the mapped payload once per emission as specified in [Behavior](references/behavior.md#child-event-forwarding).
- Resolve logical pixels, exact sRGB colors, tokens, conditional variants, and transitions consistently. Do not rely on framework theme defaults for specified values.
- Treat `activate` as one semantic activation, regardless of input modality. Prevent duplicate event emissions, especially when a framework provides both native and custom input handlers.
- Never mutate a consumer-owned property from within a controlled component. Emit its requested change and wait for the consumer to update it.
- Keep unsupported or ambiguous capabilities explicit. Preserve the rest of the contract and report the exact deviation.
- Do not substitute screenshots, simulated previews or a web prototype for a requested native framework implementation.
