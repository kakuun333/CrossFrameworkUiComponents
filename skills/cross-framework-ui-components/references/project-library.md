# Project libraries

Keep the skill installed once and store application contracts and assets in each destination repository. Copy the contents of [the sample project](../assets/examples/project-library/) into a new project to try the complete workflow. Keep screens outside the indexed components directory.

## Configure the project

Place [cfuc-ui-project.yaml](../assets/examples/project-library/cfuc-ui-project.yaml) at the project root. Only `version` is required. The other fields below show their defaults. Use slash-separated directories relative to the configuration file. Absolute paths and parent traversal are invalid. See the [schema](../assets/cfuc-ui-project.schema.json).

```yaml
version: "1.0"
components: ui/components
styles: ui/styles
icons: ui/icons
themes: ui/themes
```

## Generate, validate and preview

Run these commands from the skill directory. Replace `assets/examples/project-library` with the destination path to work on another project.

```shell
python scripts/generate_registry.py --project assets/examples/project-library
python scripts/validate_library.py --project assets/examples/project-library
python scripts/validate_spec.py assets/examples/project-library/ui/screens/settings/component.yaml --resolve
python scripts/preview.py assets/examples/project-library/ui/screens/settings/component.yaml
```

All four tools accept `--project` with a directory or configuration file. By default, validation of a single contract and preview search upwards from the source directory. Registry commands search upwards from `--root` or the working directory. The nearest file wins. A supplied library root must match the configured components directory. To work directly on the bundled library, use `--root assets/components` from the skill directory.

## Resolve components

- Use `<components>/<category>/<kebab-case-name>/component.yaml` for reusable contracts. The generator scans project sources and validates reachable standard dependencies before replacing the project's `registry.yaml`. Commit this file with the sources. Run `generate_registry.py --check --project <directory>` for a read-only check.
- Honor an explicitly supplied root contract. Resolve nested PascalCase names in the project registry first, then the bundled registry. This applies to dependencies of standard controls too. Use unique names unless a replacement is intentional. A replacement must accept the properties and events used by every caller. Preview's optional `--library` takes priority over both registries.
- A project using only styles, themes or icons can omit the components directory. Once it exists, generate the index before resolving nested names. An invalid index or mismatched entry is an error. Regenerate after contract changes.
- The sample screen embeds `ProjectSettings`, which composes `ProjectHeading` and the standard `Button`. The button's `activated` event becomes `save_requested`. The validators check the graph for unknown components, invalid bindings and cycles. `--resolve` prints just the expanded root. When expanding a bundled contract separately, pass `--project` to retain the destination's theme.

## Mix resources

```yaml
stylesheets:
  - "@/styles/stylesheet.yaml"
  - "@project/styles/stylesheet.yaml"
```

Import sheets explicitly. In the example, `app_panel` extends the shared `card` class and uses the project's `$app_inset` token. Define each class and token once. A stylesheet can import tokens with `tokens: tokens.yaml` or `tokens: "@project/styles/tokens.yaml"`.

| Reference | Location |
| --- | --- |
| `@/icons/settings.svg` | Skill's `assets/icons/settings.svg` |
| `@project/icons/workspace.svg` | Configured icons directory |
| `@project/styles/stylesheet.yaml` | Configured styles directory |
| `@project/themes/brand.yaml` | Configured themes directory |
| `tokens.yaml` | Directory of the YAML file that declares the path |

Quote paths starting with `@` in YAML. Copy assets into the native application using these same locations. Preserve their distinct namespaces when packaging files with identical names.

For components importing the standard sheet, optional `light.yaml` and `dark.yaml` in the themes directory override individual standard tokens for each palette. For example, set `accent` to change the primary color of both the title and button. Omitted values retain the corresponding standard palette. Use standard token names in these shared themes. Project classes can use aliases to those tokens. For a separate palette, set `theme: "@project/themes/brand.yaml"` or pass a filesystem path to `--theme`. The CLI option has priority. Components with independent stylesheets keep their own token namespace.
