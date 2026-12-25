"""Compile optional stylesheets to portable component layout, variants and animations."""

import json
from copy import deepcopy
from graphlib import CycleError, TopologicalSorter
from pathlib import Path, PureWindowsPath

if __package__:
    from .cfuc_ui_project import ASSETS, CONFIG, MODES
else:
    from cfuc_ui_project import ASSETS, CONFIG, MODES

STANDARD_SHEET = ASSETS / "styles/stylesheet.yaml"
PALETTES = {mode: ASSETS / f"styles/themes/{mode}.yaml" for mode in MODES}
ALIASES = {
    "text_color": "style.typography.color",
    "font_size": "style.typography.font_size",
    "border_radius": "style.corner_radius",
}
ATOMIC = {"ref", "op", "literal"}


def merge(base, patch):
    """Merge by key, replacing expressions and scalar values as units."""
    for key, value in patch.items():
        old = base.get(key)
        if (isinstance(old, dict) and isinstance(value, dict)
                and not ATOMIC.intersection(old) and not ATOMIC.intersection(value)):
            merge(old, value)
        else:
            base[key] = deepcopy(value)
    return base


def relative(owner, name, project=None):
    if Path(name).is_absolute() or PureWindowsPath(name).anchor:
        raise ValueError(f"{owner}: expected a relative YAML path, got {name}")
    if name.startswith("@project/"):
        if not project:
            raise ValueError(f"{owner}: {name} requires {CONFIG}")
        return project.resource(name, "styles", "themes")
    if name.startswith("@/"):
        path = (ASSETS / name[2:]).resolve()
        if not path.is_relative_to(ASSETS):
            raise ValueError(f"{owner}: path outside skill assets: {name}")
        return path
    return (owner.parent / name).resolve()


def order(entries, dependencies, kind):
    for key, deps in dependencies.items():
        for dep in deps:
            if dep not in entries:
                raise ValueError(f"{key}: unknown {kind} {dep!r}")
    try:
        return list(TopologicalSorter(dependencies).static_order())
    except CycleError as exc:
        raise ValueError(f"Circular {kind} reference: {' -> '.join(exc.args[1])}") from exc


def alias(value):
    return isinstance(value, str) and value.startswith("$")


def resolve_tokens(entries, theme, defs):
    from jsonschema import Draft202012Validator

    unknown = theme.keys() - entries.keys()
    if unknown:
        raise ValueError(f"Unknown theme tokens: {sorted(unknown)}")
    values = {k: theme.get(k, v["value"]) for k, v in entries.items()}
    deps = {k: [v[1:]] if alias(v) else [] for k, v in values.items()}
    types = {rule["if"]["properties"]["type"]["const"]: rule["then"]["properties"]["value"]
             for rule in defs["token"]["allOf"]}
    types["duration"] = {"type": "integer", "minimum": 0}
    for key in order(entries, deps, "token"):
        kind = entries[key]["type"]
        if deps[key]:
            target = deps[key][0]
            if entries[target]["type"] != kind:
                raise ValueError(f"Token {key}: expected {kind} alias, got {target}")
            values[key] = values[target]
        error = next(Draft202012Validator(types[kind]).iter_errors(values[key]), None)
        if error:
            raise ValueError(f"Token {key} ({kind}): {error.message}")
    return values


def expected_type(key):
    if key.endswith("color"):
        return "color"
    if key == "duration":
        return "duration"
    if key in ("opacity", "translate_y_fraction", "rotation_degrees", "grow", "shrink", "font_weight", "max_lines", "z_index",
               "grid_columns", "grid_rows", "grid_column", "grid_row", "column_span", "row_span"):
        return "number"
    if key == "wrap":
        return "boolean"
    if key == "background_image":
        return "asset"
    if key in ("font_family", "horizontal_align", "vertical_align", "overflow", "cursor",
               "background_fit", "position", "anchor_x", "anchor_y", "align", "align_self", "justify", "mode"):
        return "string"
    return "length"


class Styles:
    """One component’s shared token and class namespace."""
    def __init__(self, validator, load_yaml, project=None, watch=None):
        self.validator = validator
        self.project = project
        self.watch = watch
        self.defs = validator.schema["$defs"]
        self.load_yaml = load_yaml
        self.tokens = {}
        self.values = {}
        self.rules = {}
        self.classes = {}

    def read(self, path, kind):
        from jsonschema import Draft202012Validator

        data = self.load_yaml(path)
        json.dumps(data, allow_nan=False)
        schema = json.loads((ASSETS / f"{kind}.schema.json").read_text(encoding="utf8"))
        error = next(Draft202012Validator(schema).iter_errors(data), None)
        if error:
            raise ValueError(f"{path} {error.json_path}: {error.message}")
        return data

    def theme_tokens(self, theme, shared):
        if self.project and shared:
            theme = theme or PALETTES["light"]
            for mode, standard in PALETTES.items():
                overlay = self.project.palette(mode)
                if theme not in (standard, overlay):
                    continue
                if self.watch:
                    self.watch(overlay)
                tokens = self.read(standard, "theme")["tokens"].copy()
                if theme == overlay or overlay.exists():
                    tokens.update(self.read(overlay, "theme")["tokens"])
                return tokens
        return self.read(theme, "theme")["tokens"] if theme else {}

    def load(self, paths, theme):
        loaded = set()
        for path in paths:
            sheet = self.read(path, "stylesheet")
            if "tokens" in sheet:
                source = relative(path, sheet["tokens"], self.project)
                if source not in loaded:
                    loaded.add(source)
                    for name, entry in self.read(source, "tokens")["tokens"].items():
                        if name in self.tokens:
                            raise ValueError(f"{source}: duplicate token {name}")
                        self.tokens[name] = entry
            for name, rule in sheet["styles"].items():
                if name in self.rules:
                    raise ValueError(f"{path}: duplicate class {name}")
                self.rules[name] = rule

        self.values = resolve_tokens(self.tokens, {}, self.defs)
        overrides = self.theme_tokens(theme, STANDARD_SHEET in paths)
        if overrides:
            self.values = resolve_tokens(self.tokens, overrides, self.defs)
        deps = {k: [v["extends"]] if "extends" in v else [] for k, v in self.rules.items()}
        for name in order(self.rules, deps, "class"):
            rule = self.rules[name]
            parent = self.classes[rule["extends"]] if "extends" in rule else {}
            try:
                self.classes[name] = merge(deepcopy(parent), self.compile_rule(rule))
            except ValueError as exc:
                raise ValueError(f"Class {name}: {exc}") from exc

    def substitute(self, key, value):
        if isinstance(value, dict):
            if ATOMIC.intersection(value):
                raise ValueError("Use literals or $tokens in stylesheets, keep bindings inline")
            return {k: self.substitute(k, v) for k, v in value.items()}
        if alias(value):
            name = value[1:]
            if name not in self.tokens:
                raise ValueError(f"Unknown token {value}")
            if self.tokens[name]["type"] != expected_type(key):
                raise ValueError(f"{key} expects {expected_type(key)}, got {value}")
            return self.values[name]
        if key.endswith("color") and value == "transparent":
            return "#00000000"
        return value

    def check(self, section, data):
        schema = self.validator.evolve(schema=self.defs[section])
        error = next(schema.iter_errors(data), None)
        if error:
            raise ValueError(f"{section} {error.json_path}: {error.message}")

    def path(self, field):
        if field.startswith(("style.", "layout.")):
            return field
        if field in ALIASES:
            return ALIASES[field]
        section = "layout" if field in self.defs["layout"]["properties"] else "style"
        return f"{section}.{field}"

    def declarations(self, fields):
        result = {}
        for key, value in fields.items():
            if key in ("padding_horizontal", "padding_vertical"):
                sides = ("left", "right") if key == "padding_horizontal" else ("top", "bottom")
                padding = result.setdefault("layout", {}).setdefault("padding", dict.fromkeys(
                    ("left", "right", "top", "bottom"), 0))
                if not isinstance(padding, dict):
                    raise ValueError("Cannot combine scalar and directional padding")
                padding.update(dict.fromkeys(sides, value))
                continue
            path = [key] if key in ("style", "layout") else self.path(key).split(".")
            for segment in reversed(path):
                value = {segment: value}
            merge(result, value)
        for section, data in result.items():
            result[section] = self.substitute(section, data)
            self.check(section, result[section])
        return result

    def compile_rule(self, rule):
        base = self.declarations({k: v for k, v in rule.items() if k not in ("extends", "states", "transitions")})
        states = {k: self.declarations(v) for k, v in rule.get("states", {}).items()}
        transitions = {}
        for key, options in rule.get("transitions", {}).items():
            prop = self.path(key)
            motion = dict(duration_ms=self.substitute("duration", options["duration"]),
                          easing=options["easing"], respect_reduced_motion=options.get("respect_reduced_motion", True))
            self.check("transition", dict(target="node", properties=[prop], **motion))
            transitions[prop] = motion
        return dict(base=base, states=states, transitions=transitions)


def nodes(node):
    yield node
    for child in node.get("children", []):
        yield from nodes(child)


def state_variant(spec, name):
    for variant in spec["variants"]:
        if variant["name"] == name:
            return variant
    sources = [s for s in ("state", "properties") if name in spec[s]]
    if len(sources) != 1 or spec[sources[0]][name]["type"] != "boolean":
        raise ValueError(f"State {name} requires a named variant or one matching boolean state/property")
    priority = {"hovered": 10, "pressed": 20, "focused": 30, "disabled": 40}.get(name, 0)
    variant = dict(name=name, description=f"Stylesheet state {name}", priority=priority,
                   when={"ref": f"{sources[0]}.{name}"}, overrides=[])
    spec["variants"].append(variant)
    return variant


def apply_classes(spec, styles):
    # Explicit component animations win for each target/property pair.
    animated = {(item["target"], prop) for item in spec["animations"] for prop in item["properties"]}
    for node in nodes(spec["structure"]):
        target = node["id"]
        combined = {}
        for name in node.pop("classes", []):
            if name not in styles.classes:
                raise ValueError(f"{target}: unknown class {name}")
            merge(combined, styles.classes[name])
        for section, defaults in combined.get("base", {}).items():
            node[section] = merge(defaults, node.get(section, {}))
        for name, fields in combined.get("states", {}).items():
            overrides = state_variant(spec, name)["overrides"]
            existing = next((entry for entry in overrides if entry["target"] == target), None)
            if existing is None:
                overrides.append(dict(target=target, **fields))
            else:
                merge(existing, fields)
        for prop, options in combined.get("transitions", {}).items():
            if (target, prop) not in animated:
                spec["animations"].append(dict(target=target, properties=[prop], **options))


def resolve_styles(spec, source, validator, load_yaml, theme=None, overrides=None, project=None, watch=None):
    sheets = [relative(source, path, project) for path in spec.pop("stylesheets", [])]
    default = spec.pop("theme", None)
    if default:
        default = relative(source, default, project)
    if not sheets and (theme or any("classes" in n for n in nodes(spec["structure"]))):
        raise ValueError("Classes and themes require stylesheets")
    styles = Styles(validator, load_yaml, project, watch)
    if sheets:
        styles.load(sheets, theme or default)
        apply_classes(spec, styles)
    # Bind component colors and public defaults after theme aliases resolve.
    for section, key in (("tokens", "value"), ("properties", "default")):
        for field in spec[section].values():
            if field["type"] != "color" or not field.get(key, "").startswith("$"):
                continue
            name = field[key][1:]
            if name not in styles.tokens or styles.tokens[name]["type"] != "color":
                raise ValueError(f"Unknown color token: ${name}")
            field[key] = styles.values[name]
    if overrides is not None:
        if not isinstance(overrides, dict) or not overrides:
            raise ValueError("Expected a nonempty map from node IDs to overrides")
        patches = []
        for target, fields in overrides.items():
            if not isinstance(fields, dict) or not fields or fields.keys() - {"layout", "style"}:
                raise ValueError(f"{target}: only layout and style overrides are supported")
            patches.append(dict(target=target, **fields))
        priority = max((v["priority"] for v in spec["variants"]), default=0)
        name = "external_overrides"
        used = {variant["name"] for variant in spec["variants"]}
        while name in used:
            name += "_"
        spec["variants"].append(dict(name=name, description="Consumer overrides",
                                     when=True, priority=priority + 1, overrides=patches))
    return spec
