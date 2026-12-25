"""Build a validated, development-only dependency graph for native adapters."""
import json
from dataclasses import dataclass
from graphlib import TopologicalSorter
from pathlib import Path

from cfuc_ui_project import ASSETS, contained, load_project, project_path
from component_library import (dependency_errors, expand_dependencies, nested_components,
                               project_libraries, registry_entries)
from styles import relative
from validate_spec import load_yaml, schema_validator, validate_spec


@dataclass
class Graph:
    project: object
    roots: list
    specs: dict
    sources: dict
    dependencies: dict
    assets: dict


def resources(value):
    if isinstance(value, dict):
        for child in value.values():
            yield from resources(child)
    elif isinstance(value, list):
        for child in value:
            yield from resources(child)
    elif isinstance(value, str) and value.startswith(("@/icons/", "@project/icons/", "@/components/")):
        yield value


def resolve(project, components=(), theme=None, extra=None):
    """Resolve selected roots once, preferring project registrations at every level."""
    config = project_path(Path.cwd(), Path(project))
    project = load_project(config.parent, load_yaml, config)
    libraries = project_libraries(project)
    registry = {}
    for lib in libraries:
        for name, entry in registry_entries(lib, load_yaml).items():
            registry.setdefault(name, (lib, entry))
    roots = sorted(set(components) or {n for n, (lib, _) in registry.items() if lib == project.components})
    if not roots:
        raise ValueError("No project components. Select a registered root with --component.")
    if theme:
        theme = str(theme)
        if theme.startswith("@"):
            theme = relative(config, theme, project)
        else:
            theme = Path(theme).resolve()
        if not theme.is_file():
            raise ValueError(f"Missing theme: {theme}")
    validator = schema_validator()
    specs, sources = {}, {}
    extra = extra or {}

    def load(path):
        data = load_yaml(path)
        spec = validate_spec(path, validator, project=project,
                             theme=theme if data.get("stylesheets") else None)
        name = spec["component"]["name"]
        sources[name] = path
        return spec

    for name in roots:
        if name not in registry:
            raise ValueError(f"Unknown component: {name}")
        lib, entry = registry[name]
        spec = load(contained(lib, entry["path"]))
        if (spec["component"]["name"], spec["component"]["version"]) != (name, entry["version"]):
            raise ValueError(f"{name}: name or version differs from registry.yaml")
        specs[name] = spec
    expand_dependencies(specs, libraries, load, extra={k: sorted(v) for k, v in extra.items()})
    errors = list(dependency_errors(specs, validator))
    deps = {}
    for name, spec in sorted(specs.items()):
        children = {n["component"] for n in nested_components(spec["structure"])}
        children.update(extra.get(name, ()))
        deps[name] = sorted(children)
        errors.extend(f"{name}: missing native dependency {n}" for n in sorted(children - specs.keys()))
    if errors:
        raise ValueError("\n".join(errors))
    order = list(TopologicalSorter(deps).static_order())
    assets = {}
    for uri in sorted(set(resources(specs))):
        if uri.startswith("@project/"):
            path = project.resource(uri, "icons")
        else:
            path = contained(ASSETS, uri[2:])
        if not path.is_file():
            raise ValueError(f"Missing resource: {uri}")
        assets[uri] = path
    return Graph(project, roots, {n: specs[n] for n in order}, sources, deps, assets)


def json_bytes(data):
    return (json.dumps(data, indent=2, ensure_ascii=False, allow_nan=False) + "\n").encode("utf8")
