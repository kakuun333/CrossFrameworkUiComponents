# Development-time native sync

Run from the skill root with Python 3.10+ and the packages in `scripts/requirements.txt`. The current adapter generates Godot GDExtension C++ API fragments. It uses the same project loader, registry rules, schema validator, style resolver and dependency checks as the other skill tools. There is no additional YAML schema and no runtime dependency on Python or this skill.

## Select an output set

Use an existing project with a valid `cfuc-ui-project.yaml`. Maintain the project registry before syncing when the project defines components. Inspect existing native classes first. Use a separate generated directory for each distinct root set and target.

```sh
python scripts/validate_library.py --project /path/to/project
python scripts/sync.py --project /path/to/project --framework godot-gdextension-cpp --component Switch --theme "@/styles/themes/dark.yaml" --dry-run
python scripts/sync.py --project /path/to/project --framework godot-gdextension-cpp --component Switch --theme "@/styles/themes/dark.yaml"
python scripts/sync.py --project /path/to/project --framework godot-gdextension-cpp --component Switch --theme "@/styles/themes/dark.yaml" --check --report
```

- `--project` accepts a project directory or its config file. Project entries take precedence over standard entries.
- Repeat `--component Name` to select roots. With no selection all project registry entries are roots. A project without a component library needs explicit roots.
- Repeat `--dependency Parent=Child` for extra native composition such as a slotted control. For example, add `--dependency NavigationRail=Badge` when the host actually instantiates that badge. The parent must be reachable. Missing dependencies and cycles fail.
- `--theme` accepts a path relative to the working directory, an absolute path, `@/styles/themes/dark.yaml` or a project URI such as `@project/themes/cyan-dark.yaml` if present. A supplied theme is applied to contracts with stylesheets. Omission preserves each contract's own default.
- `--output` defaults to `Generated/CFUC` under the project root. Use a dedicated, project-relative directory. Generated files are replaced individually. Obsolete files are retained, so consume only the current manifest or regenerate into a new empty directory when removing roots. Never place hand-written files there.
- `--dry-run` lists differences without writing. `--check` exits 1 on pending changes and writes nothing. Exit 0 means the requested operation succeeded. Invalid inputs exit 2. `--report` prints a JSON summary and can be combined with either mode. Use identical selection and theme flags for generation and checking.

## Integrate the result

- `cfuc-sync.json` maps components to classes, native property names, child dependencies, asset files and output digests. `contracts.json` holds the validated resolved specifications, including tokens, all animation tracks, slots, events and acceptance conditions. These JSON files are development inputs. Exclude them from application exports.
- `assets/standard/` and `assets/project/` contain referenced local assets. Map the original URIs to packaged files or embedded resources in your own build. Audit dynamically supplied assets separately.
- Each `Cfuc<Name>.inc` is included once inside a matching hand-written class. It provides a per-instance Built flag, typed fields and setters, getters, enum hints and a private BindContract function. Use godot-cpp class and variant headers. The CLI assumes a Control base and maps size, position and path to icon_size, scroll_position and root_path. Check aliases and inherited names against the actual engine base before integration.

```cpp
// Inside class CfucSwitch after GDCLASS, with a matching generated fragment
#include "Generated/CFUC/CfucSwitch.inc"
protected:
    static void _bind_methods() { BindContract(); }
public:
    void _ready() override {
        if (Built) return;
        // Create child nodes and connect each input once here.
        Built = true;
        Refresh();
    }
private:
    void Refresh(); // Implement using the current caller-owned inputs.
```

This excerpt covers the binding boundary only. Implement the semantic control, layout, focus, accessibility, transitions, slots, event routing, lifecycle and class registration in the host. The generator does not infer a native scene or compile arbitrary DSL expressions into executable code. See [GDExtension C++](frameworks/godot/gdextension-cpp.md). Verify native builds, loading, activation, re-entry, multiple instances and visual behavior separately.

## Adapt an existing codebase

Keep a small project script when class naming, inherited properties or deployment differ. Put the skill's `scripts` directory on the Python import path. Use `native_sync.resolve(project, components, theme, extra)` to obtain the graph. Pass an iterable of root names and a parent-to-children mapping. The result has `specs` in dependency order, source paths, direct dependencies and resource paths. Use `adapters.godot.gdextension_cpp.contract(spec, cls, inherited=("disabled",))` when the actual BaseButton already supplies the disabled property. Customize aliases, constant encoding, array refresh policy and extra declarations in the project. Supply trusted source fragments only. Keep project names, custom styles and business logic out of the skill.

Run `python scripts/tests/test_sync.py -v` for the portable generator tests. Use `python scripts/validate_library.py --root assets/components` to check the bundled registry explicitly when the skill lives inside another project.
