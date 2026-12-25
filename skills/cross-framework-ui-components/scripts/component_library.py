"""Shared discovery, dependency checks and deterministic component index."""

import argparse
import json
import re
import sys
from graphlib import CycleError, TopologicalSorter
from pathlib import Path
from tempfile import NamedTemporaryFile

if __package__:
    from .styles import PALETTES, STANDARD_SHEET, Styles
    from .cfuc_ui_project import CONFIG, contained, load_project
    from .validate_spec import SKILL_ROOT, load_yaml, schema_validator, validate_spec
else:
    from styles import PALETTES, STANDARD_SHEET, Styles
    from cfuc_ui_project import CONFIG, contained, load_project
    from validate_spec import SKILL_ROOT, load_yaml, schema_validator, validate_spec

DEFAULT_LIBRARY = SKILL_ROOT / "assets" / "components"
REGISTRY_SCHEMA_VERSION = "1.0.0"
SLUG = re.compile(r"[a-z][a-z0-9]*(?:-[a-z0-9]+)*")


def nested_components(node):
    if node["kind"] == "component":
        yield node
    for child in node.get("children", []):
        yield from nested_components(child)


def type_error(source, field):
    actual, expected = source["type"], field["type"]
    if actual != expected and not (
        (expected == "number" and actual in ("integer", "length"))
        or (expected == "string" and actual in ("enum", "asset", "color"))
    ):
        return f"expected {expected}, got {actual}"
    if expected == "enum" and not set(source["enum_values"]) <= set(field["enum_values"]):
        return "source enum includes unsupported values"


def binding_error(value, field, spec, property_schema):
    """Check known types without evaluating arbitrary expressions."""
    if isinstance(value, dict):
        if "ref" in value:
            parts = value["ref"].split(".")
            if len(parts) != 2 or parts[0] not in ("properties", "tokens", "state"):
                return
            return type_error(spec[parts[0]][parts[1]], field)
        if "op" in value:
            return
        value = value["literal"]
    # Reuse the DSL's literal constraints, including colors and length bounds.
    error = next(property_schema.iter_errors(dict(field, default=value)), None)
    if error:
        return error.message
    if field["type"] == "enum" and value not in field["enum_values"]:
        return f"invalid enum value {value!r}"


def forwarding_errors(bindings, child_events, parent_events, location):
    for source, binding in bindings.items():
        target = binding["event"]
        route = f"{location}.{source} -> {target}"
        if source not in child_events:
            yield f"{route}: unknown child event {source}"
            continue
        # Local validation already checked the parent event and its required keys.
        inputs = child_events[source]["payload"]
        outputs = parent_events[target]["payload"]
        for dest, key in binding["payload"].items():
            if key not in inputs:
                yield f"{route}: unknown child payload field {key}"
                continue
            if outputs[dest].get("required") and not inputs[key].get("required"):
                yield f"{route}: optional field {key} cannot supply required field {dest}"
            error = type_error(inputs[key], outputs[dest])
            if error:
                yield f"{route}.{dest}: {error}"


def dependency_errors(specs, validator):
    graph = {name: set() for name in specs}
    property_schema = validator.evolve(schema=validator.schema["$defs"]["property"])
    for name, spec in specs.items():
        for node in nested_components(spec["structure"]):
            child = node["component"]
            location = f"{name}.{node['id']} -> {child}"
            if child not in specs:
                yield f"{location}: unknown component"
                continue
            graph[name].add(child)
            yield from forwarding_errors(
                node.get("component_events", {}), specs[child]["events"], spec["events"], location
            )
            fields = specs[child]["properties"]
            bindings = node.get("component_properties", {})
            for key, field in fields.items():
                if field.get("required") and key not in bindings:
                    yield f"{location}: missing required property {key}"
            for key, value in bindings.items():
                if key not in fields:
                    yield f"{location}: unknown property {key}"
                    continue
                error = binding_error(value, fields[key], spec, property_schema)
                if error:
                    yield f"{location}.{key}: {error}"
    try:
        TopologicalSorter(graph).prepare()
    except CycleError as exc:
        yield "Circular component dependency: " + " -> ".join(reversed(exc.args[1]))


def project_libraries(project, watch=None):
    # A styles-only project can omit the component directory entirely.
    if watch:
        watch(project.components / "registry.yaml")
    if project.components.exists():
        return [project.components, DEFAULT_LIBRARY]
    return [DEFAULT_LIBRARY]


def registry_entries(library, read):
    path = contained(library, "registry.yaml")
    data = read(path)
    if not isinstance(data, dict) or data.get("schema_version") != REGISTRY_SCHEMA_VERSION:
        raise ValueError(f'{path}: expected schema_version: "{REGISTRY_SCHEMA_VERSION}"')
    if not isinstance(data.get("components"), list):
        raise ValueError(f"{path}: expected a list of components")
    entries = {}
    for item in data["components"]:
        if not isinstance(item, dict) or not all(
            isinstance(item.get(key), str) and item[key] for key in ("name", "version", "path")
        ):
            raise ValueError(f"{path}: expected name, version and path in each entry")
        if item["name"] in entries:
            raise ValueError(f"{path}: duplicate component {item['name']}")
        entries[item["name"]] = item
    return entries


def expand_dependencies(specs, libraries, load_component, read=load_yaml, extra=None):
    """Add reachable contracts once. Locally scanned sources always beat old indexes."""
    indexes = {}
    pending = list(specs)
    while pending:
        name = pending.pop()
        children = [node["component"] for node in nested_components(specs[name]["structure"])]
        if extra:
            children.extend(extra.get(name, ()))
        for child in children:
            if child in specs:
                continue
            for library in libraries:
                if library not in indexes:
                    indexes[library] = registry_entries(library, read)
                entry = indexes[library].get(child)
                if entry is None:
                    continue
                path = contained(library, entry["path"])
                spec = load_component(path)
                meta = spec["component"]
                if meta["name"] != child or meta["version"] != entry["version"]:
                    raise ValueError(f"{path}: name or version differs from registry.yaml")
                specs[child] = spec
                pending.append(child)
                break


def collect(root, project=None):
    """Validate all sources before producing any output, ignoring the old index."""
    if project is None and root.resolve() != DEFAULT_LIBRARY:
        project = load_project(root, load_yaml)
    if project and root.resolve() != project.components:
        raise ValueError(f"--root must match the project components directory: {project.components}")
    validator = schema_validator()
    entries, specs, errors = {}, {}, []
    for path in sorted(root.rglob("component.yaml")):
        relative = path.relative_to(root)
        if (len(relative.parts) != 3 or relative.name != "component.yaml"
                or not all(SLUG.fullmatch(p) for p in relative.parts[:2])
                or not path.resolve().is_relative_to(root.resolve())):
            errors.append(f"{relative}: expected <category>/<kebab-case-name>/component.yaml inside the library")
            continue
        try:
            spec = validate_spec(path, validator, project=project)
        except ModuleNotFoundError:
            raise
        except Exception as exc:
            errors.append(f"{relative}: {exc}")
            continue
        meta = spec["component"]
        name = meta["name"]
        category = relative.parts[0]
        if meta.get("category", category) != category:
            errors.append(f"{relative}: component.category must match {category!r}")
        if name in entries:
            errors.append(f"{relative}: duplicate component {name} in {entries[name]['path']}")
            continue
        entries[name] = dict(meta, category=category, path=relative.as_posix(), tags=meta.get("tags", []))
        specs[name] = spec
    if not entries and not errors:
        errors.append(f"No component.yaml files found under {root}")
    if project:
        for theme in PALETTES.values():
            Styles(validator, load_yaml, project).load([STANDARD_SHEET], theme)
        expand_dependencies(specs, [DEFAULT_LIBRARY],
                            lambda path: validate_spec(path, validator, project=project))
    errors.extend(dependency_errors(specs, validator))
    if errors:
        raise ValueError("\n".join(errors))
    return [entries[name] for name in sorted(entries)]


def render_registry(entries):
    """Quote source strings so YAML keywords, punctuation and newlines round-trip."""
    def quote(value):
        # Preserve non-BMP text and escape line separators recognized by YAML.
        return (json.dumps(value, ensure_ascii=False)
                .replace("\x85", "\\N").replace("\u2028", "\\L").replace("\u2029", "\\P"))

    lines = [
        "# Generated by scripts/generate_registry.py. Edit each component.yaml and regenerate.",
        "# Version of this index format, independent of the individual component versions.",
        f'schema_version: "{REGISTRY_SCHEMA_VERSION}"',
        "",
        "# Search by name, description or tags, then open only the required contracts.",
        "components:",
    ]
    for entry in entries:
        lines.extend([
            "  # Unique public name used by nested component references.",
            '  - name: ' + quote(entry["name"]),
            "    # Directory grouping related controls by purpose.",
            '    category: ' + quote(entry["category"]),
            "    # Portable behavior to match against the requested UI.",
            '    description: ' + quote(entry["description"]),
            "    # Resolve this slash-separated path relative to this registry file.",
            '    path: ' + quote(entry["path"]),
            "    # Contract version to compare with an existing implementation.",
            '    version: ' + quote(entry["version"]),
            "    # Search keywords for this entry, in author-defined order.",
            '    tags:' + ('' if entry["tags"] else ' []'),
        ])
        for tag in entry["tags"]:
            lines.append('      - ' + quote(tag) + '  # Match this keyword during discovery.')
        lines.append("")
    return "\n".join(lines)


def write_registry(path, content):
    """Replace the index only after a complete UTF-8 write succeeds."""
    output = NamedTemporaryFile(dir=path.parent, delete=False)
    temporary = Path(output.name)
    try:
        with output:
            output.write(content.encode("utf-8"))
        temporary.replace(path)
    finally:
        temporary.unlink(missing_ok=True)


def run(description, *, generate=False):
    parser = argparse.ArgumentParser(description=description)
    parser.add_argument("--root", type=Path, help="Component library directory")
    parser.add_argument("--project", type=Path, help=f"Project directory or {CONFIG}")
    if generate:
        parser.add_argument("--check", action="store_true", help="Check without writing")
    args = parser.parse_args()
    try:
        root = args.root.resolve() if args.root else None
        project = None
        if args.project or root != DEFAULT_LIBRARY:
            project = load_project(root or Path.cwd(), load_yaml, args.project)
        root = root or (project.components if project else DEFAULT_LIBRARY)
        path = root / "registry.yaml"
        if project and path.is_symlink():
            raise ValueError(f"Project registry must be a regular file: {path}")
        entries = collect(root, project)
        expected = render_registry(entries)
        if generate and not args.check:
            write_registry(path, expected)
            print(f"Generated {path} ({len(entries)} components)")
        else:
            if not path.is_file() or path.read_text(encoding="utf-8") != expected:
                raise ValueError(f"{path} is missing or stale. Run scripts/generate_registry.py.")
            print(f"Library validation passed: {len(entries)} components, registry up to date.")
    except ModuleNotFoundError as exc:
        print(f"Missing {exc.name}. Install scripts/requirements.txt.", file=sys.stderr)
        return 1
    except (ValueError, OSError) as exc:
        print(f"Library validation failed:\n{exc}", file=sys.stderr)
        return 1
    return 0
