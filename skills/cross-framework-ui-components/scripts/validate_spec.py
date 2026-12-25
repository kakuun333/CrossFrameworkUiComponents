#!/usr/bin/env python3
"""Validate a portable component YAML against its schema and selected semantics."""

import argparse
import json
import re
import sys
from pathlib import Path

if __package__:
    from .styles import STANDARD_SHEET, relative, resolve_styles
    from .cfuc_ui_project import CONFIG, check_assets, load_project
else:
    from styles import STANDARD_SHEET, relative, resolve_styles
    from cfuc_ui_project import CONFIG, check_assets, load_project

SKILL_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_SCHEMA = SKILL_ROOT / "assets" / "component.schema.json"
REFERENCE_PREFIXES = {"properties", "state", "tokens", "event", "environment"}
ENVIRONMENT_FIELDS = {
    "viewport_width", "viewport_height", "prefers_reduced_motion", "direction"
}
EVENT_FIELDS = {"value", "key", "x", "y", "delta_x", "delta_y"}


def load_yaml(path):
    """Load JSON-compatible YAML, rejecting duplicate mapping keys."""
    import yaml

    class UniqueKeyLoader(yaml.SafeLoader):
        pass

    # Use YAML 1.2-style boolean literals so on/off/yes/no remain strings.
    bool_tag = "tag:yaml.org,2002:bool"
    UniqueKeyLoader.yaml_implicit_resolvers = {
        prefix: [(tag, pattern) for tag, pattern in resolvers if tag != bool_tag]
        for prefix, resolvers in yaml.SafeLoader.yaml_implicit_resolvers.items()
    }
    UniqueKeyLoader.add_implicit_resolver(
        bool_tag, re.compile(r"^(?:true|True|TRUE|false|False|FALSE)$"), list("tTfF")
    )

    def construct_mapping(loader, node, deep=False):
        mapping = {}
        for key_node, value_node in node.value:
            key = loader.construct_object(key_node, deep=deep)
            if not isinstance(key, str):
                raise yaml.constructor.ConstructorError(
                    None, None, "YAML mapping keys must be strings", key_node.start_mark
                )
            if key in mapping:
                raise yaml.constructor.ConstructorError(
                    None, None, f"Duplicate YAML key: {key}", key_node.start_mark
                )
            mapping[key] = loader.construct_object(value_node, deep=deep)
        return mapping

    UniqueKeyLoader.add_constructor(
        yaml.resolver.BaseResolver.DEFAULT_MAPPING_TAG, construct_mapping
    )
    with path.open(encoding="utf-8-sig") as source:
        try:
            return yaml.load(source, Loader=UniqueKeyLoader)
        except yaml.YAMLError as exc:
            raise ValueError(f"{path}: {exc}") from exc


def path_text(path):
    text = "$"
    for part in path:
        text += f"[{part}]" if isinstance(part, int) else f".{part}"
    return text


def semantic_errors(spec):
    """Check relationships that the structural JSON Schema cannot enforce."""
    errors = []
    nodes = {}
    slot_uses = {}
    states = spec["state"]
    props = spec["properties"]
    tokens = spec["tokens"]
    events = spec["events"]
    slots = spec["slots"]

    def report(path, message):
        errors.append(f"{path_text(path)}: {message}")

    def lookup(mapping, key, path, kind):
        if key not in mapping:
            report(path, f"Unknown {kind}: {key}")
            return False
        return True

    def register_node(node, path):
        node_id = node["id"]
        if node_id in nodes:
            report(path + ["id"], f"Duplicate node identifier: {node_id}")
        else:
            nodes[node_id] = node
        kind = node["kind"]
        if kind != "polyline":
            for field in ("points", "stroke_width"):
                if field in node.get("style", {}):
                    report(path + ["style", field], "Only polyline nodes support this field")
        specific_fields = {
            "text": {"text"},
            "image": {"asset"},
            "icon": {"asset"},
            "slot": {"slot"},
            "input": {"input"},
            "component": {"component", "component_properties", "component_events"},
        }
        all_specific = set().union(*specific_fields.values())
        for key in (set(node) & all_specific) - specific_fields.get(kind, set()):
            report(path + [key], f"Field is not valid for node kind {kind!r}")
        if kind == "slot":
            slot_name = node["slot"]
            if lookup(slots, slot_name, path + ["slot"], "slot"):
                slot_uses[slot_name] = slot_uses.get(slot_name, 0) + 1
        for index, child in enumerate(node.get("children", [])):
            label = child.get("input", {}).get("outline_label")
            if label and not any(n["id"] == label and n["kind"] == "text" for n in node["children"]):
                report(path + ["children", index, "input", "outline_label"], "Expected a sibling text node")
            register_node(child, path + ["children", index])

    register_node(spec["structure"], ["structure"])

    for name, slot in slots.items():
        upper = slot["max_children"]
        if upper is not None and upper < slot["min_children"]:
            report(["slots", name], "max_children must be at least min_children")
        count = slot_uses.get(name, 0)
        if count != 1:
            report(["slots", name], f"Expected one slot insertion point, found {count}")

    if spec["behavior"]["state_management"] == "stateless" and states:
        report(["behavior", "state_management"], "Stateless components cannot declare persistent state")

    for section in ("properties", "state"):
        for name, field in spec[section].items():
            if field["type"] == "enum" and "default" in field:
                if field["default"] not in field["enum_values"]:
                    report([section, name, "default"], "Default is not an allowed enum value")

    def check_reference(value, path, allow_event=False):
        parts = value.split(".")
        if len(parts) < 2 or parts[0] not in REFERENCE_PREFIXES:
            report(path, f"Invalid reference: {value}")
            return
        prefix, name = parts[:2]
        mappings = {"properties": props, "state": states, "tokens": tokens}
        if prefix in mappings:
            mapping = mappings[prefix]
            if lookup(mapping, name, path, f"{prefix} field"):
                if len(parts) > 2 and mapping[name]["type"] != "object":
                    report(path, f"Cannot access a nested field on {mapping[name]['type']}")
        elif prefix == "environment":
            if name not in ENVIRONMENT_FIELDS or len(parts) != 2:
                report(path, f"Unknown environment field: {value}")
        elif prefix == "event":
            if not allow_event:
                report(path, "Event data may be referenced only during an interaction")
            elif name not in EVENT_FIELDS:
                report(path, f"Unknown normalized event field: {name}")
            elif len(parts) > 2 and name != "value":
                report(path, "Only structured event.value permits nested access")

    def walk_references(value, path, allow_event=False):
        if isinstance(value, dict):
            # Payload maps contain field names, including legal names like "ref".
            if path[0] == "structure" and path[-1] == "component_events":
                return
            if set(value) == {"literal"}:
                return
            if set(value) == {"ref"} and isinstance(value["ref"], str):
                check_reference(value["ref"], path + ["ref"], allow_event)
                return
            for key, child in value.items():
                walk_references(child, path + [key], allow_event)
        elif isinstance(value, list):
            for index, child in enumerate(value):
                walk_references(child, path + [index], allow_event)

    def named_items(items, path):
        names = set()
        for i, item in enumerate(items):
            name = item["name"]
            if name in names:
                report(path + [i, "name"], f"Duplicate name: {name}")
            names.add(name)

    def check_target(target, path):
        return lookup(nodes, target, path, "node")

    def check_trigger(trigger, path):
        check_target(trigger["target"], path + ["target"])

    def check_overrides(overrides, path):
        seen = set()
        for i, override in enumerate(overrides):
            target = override["target"]
            check_target(target, path + [i, "target"])
            style = override.get("style", {})
            if target in nodes and ("points" in style or "stroke_width" in style):
                if nodes[target]["kind"] != "polyline":
                    report(path + [i, "style"], "Only polyline nodes support points and stroke_width")
                elif "points" in style and len(style["points"]) != len(nodes[target]["style"]["points"]):
                    report(path + [i, "style", "points"], "Polyline overrides must preserve the vertex count")
            if target in seen:
                report(path + [i, "target"], f"Duplicate override target: {target}")
            seen.add(target)

    for section in ("variants", "responsive"):
        named_items(spec[section], [section])
        for i, item in enumerate(spec[section]):
            check_overrides(item["overrides"], [section, i, "overrides"])
            if section == "responsive":
                for axis in ("width", "height"):
                    minimum = item.get(f"min_{axis}")
                    maximum = item.get(f"max_{axis}")
                    if minimum is not None and maximum is not None and minimum > maximum:
                        report([section, i], f"min_{axis} exceeds max_{axis}")

    def check_payload(event, payload, path, require_fields):
        if not lookup(events, event, path, "event"):
            return
        declared = events[event]["payload"]
        for key in payload:
            lookup(declared, key, path + [key], "event payload field")
        if require_fields:
            for key, field in declared.items():
                if field.get("required", False) and key not in payload:
                    report(path, f"Missing required event payload field: {key}")

    for node_id, node in nodes.items():
        for source, binding in node.get("component_events", {}).items():
            path = ["structure", node_id, "component_events", source]
            check_payload(binding["event"], binding["payload"], path + ["payload"], True)

    interactions = spec["behavior"]["interactions"]
    named_items(interactions, ["behavior", "interactions"])
    for i, interaction in enumerate(interactions):
        path = ["behavior", "interactions", i]
        check_trigger(interaction["trigger"], path + ["trigger"])
        for j, action in enumerate(interaction["actions"]):
            action_path = path + ["actions", j]
            if action["type"] == "set_state":
                lookup(states, action["state"], action_path + ["state"], "internal state")
            else:
                check_payload(
                    action["event"], action["payload"], action_path + ["payload"], True
                )
        walk_references(interaction, path, allow_event=True)

    def has_path(node, dotted_path):
        value = node
        for segment in dotted_path.split("."):
            if not isinstance(value, dict) or segment not in value:
                return False
            value = value[segment]
        return True

    def node_path_exists(target, dotted_path):
        if has_path(nodes[target], dotted_path):
            return True
        return any(
            override["target"] == target and has_path(override, dotted_path)
            for section in ("responsive", "variants")
            for item in spec[section]
            for override in item["overrides"]
        )

    def check_node_path(target, dotted_path, path):
        if check_target(target, path) and not node_path_exists(target, dotted_path):
            report(path, f"Unknown node property path: {target}.{dotted_path}")

    for i, transition in enumerate(spec["animations"]):
        path = ["animations", i]
        for j, prop_path in enumerate(transition["properties"]):
            check_node_path(transition["target"], prop_path, path + ["properties", j])

    for section in ("behavior", "visual"):
        tests = spec["acceptance"][section]
        path = ["acceptance", section]
        named_items(tests, path)
        for i, test in enumerate(tests):
            test_path = path + [i]
            for initial_ref in test["given"]:
                check_reference(initial_ref, test_path + ["given", initial_ref])
            for j, step in enumerate(test.get("when", [])):
                check_trigger(step["trigger"], test_path + ["when", j, "trigger"])
                for key in step.get("data", {}):
                    if key not in EVENT_FIELDS:
                        report(test_path + ["when", j, "data", key], "Unknown normalized event field")
            for j, expected in enumerate(test["expect"]):
                expected_path = test_path + ["expect", j]
                if section == "visual" or expected.get("type") == "node":
                    check_node_path(expected["target"], expected["path"], expected_path)
                elif expected["type"] == "event":
                    check_payload(
                        expected["event"],
                        expected.get("payload", {}),
                        expected_path,
                        False,
                    )
                elif expected["type"] == "value":
                    check_reference(expected["ref"], expected_path + ["ref"])

    for section, value in spec.items():
        # Interaction expressions were checked separately with event context enabled.
        if section != "behavior":
            walk_references(value, [section])

    return errors


def schema_validator(path=DEFAULT_SCHEMA):
    """Check the DSL schema once, including when validating a whole library."""
    from jsonschema import Draft202012Validator

    with path.open(encoding="utf-8-sig") as source:
        schema = json.load(source)
    Draft202012Validator.check_schema(schema)
    return Draft202012Validator(schema)


def check_structure(specification, validator):
    json.dumps(specification, allow_nan=False)
    structural = sorted(validator.iter_errors(specification), key=lambda e: str(list(e.path)))
    if structural:
        details = [f"{path_text(e.path)}: {e.message}" for e in structural]
        raise ValueError("Schema validation failed:\n  " + "\n  ".join(details))


def validate_spec(path, validator, *, theme=None, overrides=None, loader=load_yaml,
                  project=None, watch=None, inherited_theme=None):
    """Validate the source contract and return a portable, expanded component."""
    specification = loader(path)
    check_structure(specification, validator)
    if inherited_theme and any(relative(path, ref, project) == STANDARD_SHEET
                               for ref in specification.get("stylesheets", [])):
        theme = inherited_theme
    expand = overrides is not None or "stylesheets" in specification
    specification = resolve_styles(specification, path, validator, loader, theme, overrides, project, watch)
    if expand:
        check_structure(specification, validator)
    semantic = semantic_errors(specification)
    if semantic:
        raise ValueError("Semantic validation failed:\n  " + "\n  ".join(semantic))
    check_assets(specification, project, watch)
    return specification


def validate_project_spec(path, validator, project, theme=None, overrides=None):
    """Validate the selected graph while returning only the expanded root."""
    if __package__:
        from .component_library import dependency_errors, expand_dependencies, project_libraries
    else:
        from component_library import dependency_errors, expand_dependencies, project_libraries

    spec = validate_spec(path, validator, project=project, theme=theme, overrides=overrides)
    if theme is None:
        default = load_yaml(path).get("theme")
        if default:
            theme = relative(path, default, project)

    def load(child):
        return validate_spec(child, validator, project=project, inherited_theme=theme)

    specs = {spec["component"]["name"]: spec}
    expand_dependencies(specs, project_libraries(project), load)
    errors = list(dependency_errors(specs, validator))
    if errors:
        raise ValueError("\n".join(errors))
    return spec


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("specification", type=Path, help="Component YAML specification")
    parser.add_argument("--schema", type=Path, default=DEFAULT_SCHEMA, help="JSON Schema path")
    parser.add_argument("--project", type=Path, help=f"Project directory or {CONFIG}")
    parser.add_argument("--theme", type=Path, help="Use this theme instead of the default")
    parser.add_argument("--overrides", type=Path, help="YAML layout/style overrides keyed by node ID")
    parser.add_argument("--resolve", action="store_true", help="Print expanded component JSON to stdout")
    args = parser.parse_args()

    try:
        overrides = load_yaml(args.overrides) if args.overrides else None
        if args.overrides and overrides is None:
            raise ValueError("Empty overrides file")
        validator = schema_validator(args.schema)
        project = load_project(args.specification.parent, load_yaml, args.project)
        theme = args.theme.resolve() if args.theme else None
        if project:
            spec = validate_project_spec(args.specification.resolve(), validator, project, theme, overrides)
        else:
            spec = validate_spec(args.specification, validator, theme=theme, overrides=overrides)
    except ModuleNotFoundError as exc:
        print(
            f"Missing validation dependency: {exc.name}. "
            "Install scripts/requirements.txt in the active Python environment.",
            file=sys.stderr,
        )
        return 1
    except ValueError as exc:
        print(exc, file=sys.stderr)
        return 1
    except Exception as exc:
        print(f"Unable to load specification or schema: {exc}", file=sys.stderr)
        return 1

    if args.resolve:
        print(json.dumps(spec, indent=2))
    else:
        print(f"Specification validation passed: {args.specification}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
