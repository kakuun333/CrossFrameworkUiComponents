"""Generate typed class-body fragments for hand-written godot-cpp Controls."""
import json
import re


def pascal(key):
    return "".join(word.capitalize() for word in key.split("_"))


TYPES = {"string": ("godot::String", "STRING"), "boolean": ("bool", "BOOL"),
         "integer": ("int32_t", "INT"), "array": ("godot::Array", "ARRAY"),
         "number": ("float", "FLOAT")}
TYPES["asset"] = TYPES["enum"] = TYPES["string"]
TYPES["length"] = TYPES["number"]

TYPES["color"] = ("godot::Color", "COLOR")
ALIASES = {"size": "icon_size", "position": "scroll_position", "path": "root_path"}


def quote(value):
    # Emit UTF-8 bytes without relying on the compiler's source code page.
    if "\0" in value:
        raise ValueError("Embedded NUL in string default")
    return '"' + "".join(chr(b) if 32 <= b < 127 and b not in (34, 92)
                         else f"\\{b:03o}" for b in value.encode("utf8")) + '"'


def literal(value):
    if isinstance(value, str):
        return "godot::String::utf8(" + quote(value) + ")"
    if isinstance(value, list):
        return "godot::Array::make(" + ", ".join(map(literal, value)) + ")" if value else "godot::Array()"
    if isinstance(value, dict):
        items = " ".join(f"d[{literal(k)}] = {literal(v)};" for k, v in value.items())
        return "[]() { godot::Dictionary d; " + items + " return d; }()"
    if value is None:
        return "godot::Variant()"
    return json.dumps(value, allow_nan=False)


def contract(spec, cls, *, inherited=(), aliases=None, encode=literal,
             refresh_arrays=True, extra_fields=(), extra_methods=()):
    """Return C++ for the given host class, without creating or registering a node."""
    aliases = ALIASES if aliases is None else aliases
    fields, methods, bindings = [], [], []
    seen, members = set(), set()
    if not re.fullmatch("[A-Za-z][A-Za-z0-9_]*", cls):
        raise ValueError(f"Invalid C++ class name: {cls}")
    for key, prop in spec["properties"].items():
        api = aliases.get(key, key)
        member = pascal(key)
        if not re.fullmatch("[a-z][a-z0-9_]*", api) or api in seen or member in members:
            raise ValueError(f"{cls}: invalid or duplicate native property {api}")
        seen.add(api)
        members.add(member)
        if key in inherited:
            continue
        t, variant = TYPES[prop["type"]]
        value = encode(prop["default"])
        if variant == "COLOR":
            value = "godot::Color::html(" + value + ")"
        fields.append(f"    {t} Input{member} = {value};")
        methods.extend([f"    {t} Get{member}() const {{ return Input{member}; }}",
                        f"    void Set{member}({t} Next)", "    {"])
        if variant != "ARRAY" or not refresh_arrays:
            methods.append(f"        if (Input{member} == Next) return;")
        methods.extend([f"        Input{member} = Next;", "        if (Built) Refresh();", "    }"])
        hint = ""
        if "enum_values" in prop:
            if any("," in v or ":" in v for v in prop["enum_values"]):
                raise ValueError(f"{cls}.{key}: cannot encode enum hint")
            hint = ", godot::PROPERTY_HINT_ENUM, " + quote(",".join(prop["enum_values"]))
        bindings.extend([f'        godot::ClassDB::bind_method(godot::D_METHOD("set_{api}", "{api}"), &{cls}::Set{member});',
                         f'        godot::ClassDB::bind_method(godot::D_METHOD("get_{api}"), &{cls}::Get{member});',
                         f'        ADD_PROPERTY(godot::PropertyInfo(godot::Variant::{variant}, "{api}"{hint}), "set_{api}", "get_{api}");'])
    for key, event in spec["events"].items():
        params = "".join(f', godot::PropertyInfo(godot::Variant::{TYPES[field["type"]][1]}, "{arg}")'
                         for arg, field in event["payload"].items())
        bindings.append(f'        ADD_SIGNAL(godot::MethodInfo("{key}"{params}));')
    fields.extend(extra_fields)
    methods.extend(extra_methods)
    return "\n".join(["private:", "    bool Built{ false };", *fields,
                      "    static void BindContract()", "    {", *bindings, "    }", "public:", *methods])
