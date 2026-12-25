# CrossFrameworkUiComponents

## Repository layout

Run builds, tests and documentation commands from the repository root. Keep runtime scripts, Python requirements, assets, references and optional UI metadata with `skills/cross-framework-ui-components/SKILL.md`. Resolve paths inside the skill from its own directory. Keep repository-level build tooling in the repository's `scripts/` and tests in `tests/`.

Run `python -m unittest discover -s tests` for repository tests. Regenerate both languages with `python scripts/generate_docs.py` after schema edits.

## Build Scripts

- Use Python with snake_case filenames for build and automation scripts. Prefer the standard library.
- Keep repository-level scripts in `scripts/`. Resolve paths relative to the script's directory.
- Give each example a standalone `build.py` with its own framework logic and dependency management. Do not add a central example builder or depend on repository Python modules or other examples.
- Write example outputs and intermediate files to the repository's `build/examples/<path-under-examples>/`. Clean only the selected example's output.
- Offer an interactive menu and support `build`, `run`, `clean`, `rebuild`, `--config debug|release`, `--verbose`, `--non-interactive` and `--help` where applicable.
- Return a non-zero exit code on failure. Document prerequisites and commands in each example's `README.md`.

## Naming Conventions

Apply these conventions to new files and directories and to paths being renamed. Follow the target framework's conventions when generating native component implementations. Introduce exceptions only when a tool, framework, or format requires them.

| Item | Convention | Example |
| --- | --- | --- |
| General directories | `kebab-case` | `examples/` |
| Skill directories | `kebab-case` | `ui-component/` |
| Component directories and path identifiers | `kebab-case` | `switch/` |
| Markdown documentation | `kebab-case` | `design-tokens.md` |
| YAML files | `kebab-case` | `switch.yaml` |
| JSON Schema files | `kebab-case` with the `.schema.json` suffix | `component.schema.json` |
| Python source files | `snake_case` | `generate_docs.py` |
| React component names and files | `PascalCase` | `SettingsPanel.tsx` |
| React component CSS modules | Match the component name | `SettingsPanel.module.css` |
| General JavaScript and TypeScript files | `camelCase` | `componentRegistry.ts` |
| General CSS files | `kebab-case` | `main.css` |
| C++ class files | `PascalCase` | `ComponentManager.cpp` |
| Slint files | `kebab-case` | `switch.slint` |
| Rust source files | `snake_case` | `component_manager.rs` |
| Test screenshots | `kebab-case` | `button-focused.png` |
| Locale identifiers | Preserve BCP 47 casing | `zh-TW` |

### Directories and reserved names

- Use `src/` for source code, `tests/` for tests, `ui/` for UI definitions, and `dependencies/` for third-party dependencies.
- Preserve names and casing required by tools, frameworks, and the Agent Skills specification, including `AGENTS.md`, `SKILL.md`, `README.md`, `CMakeLists.txt`, `package.json`, and `agents/openai.yaml`.
- Preserve format-specific suffixes and locale segments, as in `component.template.yaml` and `docs.zh-TW.json`.

### Component specifications

- Use `skills/cross-framework-ui-components/assets/components/` as the project's standard component library. Resolve names through `registry.yaml` and reuse those contracts across examples and framework implementations.
- Use `skills/cross-framework-ui-components/assets/icons/` as the project's standard icon library. Reference its SVGs as `@/icons/<kebab-case-name>.svg` in YAML. Reuse a matching icon before adding a new one.
- Store each bundled specification at `skills/cross-framework-ui-components/assets/components/<category>/<kebab-case-name>/component.yaml`. For example, use `skills/cross-framework-ui-components/assets/components/inputs/switch/component.yaml` for `Switch`.
- Use `PascalCase` for public component names and nested component references. Use `snake_case` for DSL keys and identifiers such as node IDs, properties, events, slots, and tokens.

### Renaming files and directories

- Update all affected imports, asset references, build scripts, configuration files, documentation links, tests, and Git submodule paths. Match path casing exactly, including on case-insensitive filesystems.
- When a bundled specification moves, regenerate the registry with `python skills/cross-framework-ui-components/scripts/generate_registry.py` and verify it with `python skills/cross-framework-ui-components/scripts/validate_library.py`.
