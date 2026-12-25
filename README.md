# CrossFrameworkUiComponents

**English** · [繁體中文](README.zh-TW.md)

Generate consistent native UI components from portable YAML specifications.

## Standard libraries

- [Components](skills/cross-framework-ui-components/assets/components/) define the shared API, appearance and behavior for all framework examples. Look up public names in the [registry](skills/cross-framework-ui-components/assets/components/registry.yaml) and use them in `kind: component` nodes.
- [Icons](skills/cross-framework-ui-components/assets/icons/) supply shared SVGs. Use `kind: icon` with a path such as `asset: "@/icons/home.svg"`. The [icon gallery](docs/content/assets/icons.md) lists the paths.

## Use the skill

Use the [skill directory](skills/cross-framework-ui-components/) directly or copy it into your tool's skills directory. [SKILL.md](skills/cross-framework-ui-components/SKILL.md) describes the workflow. Its assets, references and Python tools travel with it. Run the following commands from the directory containing `SKILL.md` in a Python 3.10+ environment.

```shell
python -m pip install -r scripts/requirements.txt
python scripts/validate_spec.py assets/component.template.yaml
python scripts/validate_library.py
```

## Use a project library

Copy [the sample project](skills/cross-framework-ui-components/assets/examples/project-library/) into a new project. Its `cfuc-ui-project.yaml` locates components, styles, icons and themes. A project component takes priority over a standard component with the same name. Use `@/` for skill assets and `@project/` for project resources. See [Project libraries](skills/cross-framework-ui-components/references/project-library.md).

Run from the skill directory. Replace the sample path with your project path.

```shell
python scripts/generate_registry.py --project assets/examples/project-library
python scripts/validate_library.py --project assets/examples/project-library
python scripts/preview.py assets/examples/project-library/ui/screens/settings/component.yaml
```

## Live preview

Run both commands from the repository root in the same Python environment. Install dependencies once per environment. Save changes to a component, its children or shared styles to refresh the browser. Press Ctrl+C to stop.

```shell
python -m pip install -r skills/cross-framework-ui-components/scripts/requirements.txt
python skills/cross-framework-ui-components/scripts/preview.py skills/cross-framework-ui-components/assets/examples/notification-settings/component.yaml
```

Try changing the switch properties and the button label in [NotificationSettings](skills/cross-framework-ui-components/assets/examples/notification-settings/component.yaml). See the [asset examples](docs/content/index.md#preview-the-assets) or [Traditional Chinese examples](docs/content/zh-TW/index.md#preview-the-assets) for stylesheet, theme and event bindings.

## Forward child events

Use `schema_version: "1.3.0"` for all component YAML files. Bind `component_events` on each `kind: component` instance. The [two-switch example](docs/content/index.md#forward-child-events) binds separate settings to two Switch instances and forwards each request to its own parent event. See the [mapping rules](skills/cross-framework-ui-components/references/specification.md#forwarding-child-events).

## Share styles across components

The examples and preview follow the system color scheme by default. Choose **Light** or **Dark** in the theme picker to override it. Compare the [light screenshot](tests/screenshots/react/default.png) and [dark screenshot](tests/screenshots/react/dark.png).

The standard components use [shared color roles](skills/cross-framework-ui-components/assets/styles/tokens.yaml). Edit [light.yaml](skills/cross-framework-ui-components/assets/styles/themes/light.yaml) and [dark.yaml](skills/cross-framework-ui-components/assets/styles/themes/dark.yaml), then regenerate the standalone examples and documentation from the repository root.

```shell
python scripts/generate_theme_colors.py
python scripts/generate_theme_colors.py --check
python scripts/generate_docs.py
```

Pass `--light path/to/light.yaml` or `--dark path/to/dark.yaml` to the color generator for custom palettes. The generated files are checked in so that both examples build independently. Run the generator with its default arguments to restore the standard palettes.

Use optional classes, typed tokens and themes in DSL 1.3.0. From the repository root, expand the [example button](skills/cross-framework-ui-components/assets/styles/example/component.yaml) into a JSON contract for a native adapter.

```shell
python skills/cross-framework-ui-components/scripts/validate_spec.py skills/cross-framework-ui-components/assets/styles/example/component.yaml --resolve
python skills/cross-framework-ui-components/scripts/validate_spec.py skills/cross-framework-ui-components/assets/styles/example/component.yaml --theme skills/cross-framework-ui-components/assets/styles/themes/dark.yaml --resolve
```

The [stylesheet guide](skills/cross-framework-ui-components/references/stylesheets.md) covers inheritance, state precedence, transitions and consumer overrides.

## Run tests

From the repository root, use a Python 3.10+ virtual environment.

```shell
python -m pip install -r skills/cross-framework-ui-components/scripts/requirements.txt -r scripts/requirements-docs.txt
python -m unittest discover -s tests -v
```

## Build examples

Both the React and Slint C++ versions of **Example Project** use every component in the standard library. A `Card` groups the header `Image` and two columns comparing enabled and disabled controls. Each column shows both `TextField` variants, a `Checkbox` group, checked and unchecked `Switch` controls, a `RadioButton` group for Stereo and Mono, standard, centered and range `Slider` variants and a Save Changes `Button`. Editing either enabled field updates all four views of the profile name. Select **All** to toggle Email and SMS together. A dash indicates that only one channel is selected. Saving prints the profile name, both channel selections, the audio mode, the volume, balance, selected range and four switch values to the console.

Open **Demos → Dropdown menus** to try both [ExposedDropdownMenu](skills/cross-framework-ui-components/assets/components/inputs/exposed-dropdown-menu/component.yaml) modes. Choose a size from the read-only field or type `yo` in the editable City field to narrow the list to New York and Tokyo.

Each example manages its dependencies and writes to `build/examples/react/` or `build/examples/slint/cpp/` at the repository root. See [React](examples/react/README.md) and [Slint C++](examples/slint/cpp/README.md) for prerequisites. Omit the action for a menu or use `--help` for options.

```shell
python examples/react/build.py build-and-test --non-interactive
python examples/slint/cpp/build.py build-and-test --non-interactive
```

Run `python skills/cross-framework-ui-components/scripts/validate_library.py` separately to check the shared specifications.

## Godot implementation guides

Start with the [Godot Engine adapter](skills/cross-framework-ui-components/references/frameworks/godot/godot.md). Choose the language guide that matches the project. The example directories currently contain implementation plans only.

| Implementation | Guide | Example layout |
| --- | --- | --- |
| GDScript | [GDScript adapter](skills/cross-framework-ui-components/references/frameworks/godot/gdscript.md) | [`examples/godot/gdscript/`](examples/godot/gdscript/README.md) |
| GDExtension C++ | [C++ adapter](skills/cross-framework-ui-components/references/frameworks/godot/gdextension-cpp.md) | [`examples/godot/gdextension/cpp/`](examples/godot/gdextension/cpp/README.md) |

## Build documentation

    python scripts/build_docs.py build

See [documentation](docs/README.md) for more information.

Keep the English `README.md` and Traditional Chinese `README.zh-TW.md` together in each directory. Use `README.<BCP-47>.md` for translations, link the versions near the title and update both when commands or behavior change.
