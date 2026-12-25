"""Run with python -m unittest discover -s tests -p test_component_library.py."""

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import yaml

SKILL_SCRIPTS = Path(__file__).resolve().parents[1] / "skills/cross-framework-ui-components/scripts"
sys.path.insert(0, str(SKILL_SCRIPTS))

from component_library import DEFAULT_LIBRARY, collect, render_registry
from validate_spec import load_yaml, schema_validator, validate_spec

sys.path.pop(0)


class BundledTests(unittest.TestCase):
    def test_registry_matches_sources(self):
        entries = collect(DEFAULT_LIBRARY)
        index = DEFAULT_LIBRARY / "registry.yaml"
        self.assertEqual(index.read_text(encoding="utf-8"), render_registry(entries))
        self.assertEqual(load_yaml(index), {"schema_version": "1.0.0", "components": entries})
        names = [entry["name"] for entry in entries]
        self.assertEqual(names, sorted(names))
        self.assertTrue({"Badge", "Button", "Checkbox", "DatePicker", "Divider", "ExposedDropdownMenu", "FabMenu", "FloatingActionButton", "IconButton", "LoadingIndicator", "NavigationRail", "RadioButton", "ScrollField", "Slider", "Switch", "TextField",
                         "GridView", "Lists", "ProgressIndicator", "Scrollbar", "ScrollView", "Search", "SideSheet", "Snackbar", "SplitButton", "Tooltip", "VerticalMenu", "Card", "Carousel", "Dialog", "Image"} <= set(names))
        for entry in entries:
            spec = load_yaml(DEFAULT_LIBRARY / entry["path"])
            self.assertEqual(spec["component"]["name"], entry["name"])
            self.assertTrue(spec["acceptance"]["behavior"])
            self.assertTrue(spec["acceptance"]["visual"])

    def test_generated_theme_colors_match_shared_tokens(self):
        subprocess.run([sys.executable, SKILL_SCRIPTS.parents[2] / "scripts/generate_theme_colors.py",
                        "--check"], check=True)

    def test_polyline_morph_requires_matching_vertices(self):
        path = DEFAULT_LIBRARY / "inputs/checkbox/component.yaml"
        spec = load_yaml(path)
        mixed = next(rule for rule in spec["variants"] if rule["name"] == "mixed")
        mixed["overrides"][0]["style"]["points"].pop()
        with self.assertRaisesRegex(ValueError, "vertex count"):
            validate_spec(path, schema_validator(), loader=lambda source: spec if source == path else load_yaml(source))

    def test_yaml_items_have_comments(self):
        for path in DEFAULT_LIBRARY.rglob("*.yaml"):
            previous = ""
            for number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
                if line.strip() and not line.lstrip().startswith("#"):
                    self.assertTrue("  #" in line or "- #" in line or previous.lstrip(" -").startswith("#"),
                                    f"{path}:{number} needs a field comment")
                previous = line


class ForwardingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.validator = schema_validator()

    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.parent_path = self.root / "settings/notification-settings/component.yaml"
        self.child_path = self.root / "inputs/switch/component.yaml"
        self.parent_path.parent.mkdir(parents=True)
        self.child_path.parent.mkdir(parents=True)
        self.child = load_yaml(DEFAULT_LIBRARY / "inputs/switch/component.yaml")
        self.child_path.write_text(json.dumps(self.child), encoding="utf-8")

        # Exercise the published two-instance fragment in a complete parent contract.
        page = DEFAULT_LIBRARY.parents[3] / "docs/content/index.md"
        section = page.read_text(encoding="utf-8").split("## Forward child events")[1]
        fragment = section.split("```yaml\n")[1].split("```")[0]
        self.parent = validate_spec(DEFAULT_LIBRARY / "layout/card/component.yaml", self.validator)
        self.parent.update(yaml.safe_load(fragment))
        self.parent["component"].update(name="NotificationSettings", category="settings")
        self.parent["slots"] = {}
        self.parent["variants"] = []
        self.parent["acceptance"] = {"behavior": [], "visual": []}
        self.parent["properties"] = {
            name: {"type": "boolean", "required": True, "description": name}
            for name in ("email_enabled", "sms_enabled")
        }
        self.email, self.sms = self.parent["structure"]["children"]
        self.route = self.sms["component_events"]["checked_changed"]

    def resolve(self):
        self.parent_path.write_text(json.dumps(self.parent), encoding="utf-8")
        return validate_spec(self.parent_path, self.validator)

    def test_independent_bindings_round_trip(self):
        result = self.resolve()
        self.assertEqual(result["schema_version"], "1.3.0")
        for name, node in zip(("email", "sms"), result["structure"]["children"]):
            self.assertEqual(node["component_properties"]["checked"], {"ref": f"properties.{name}_enabled"})
            self.assertEqual(node["component_events"]["checked_changed"], {
                "event": f"{name}_enabled_changed", "payload": {"enabled": "checked"}
            })
        self.assertEqual(len(collect(self.root)), 2)

    def test_styles_preserve_routes(self):
        sheet = self.parent_path.parent / "stylesheet.yaml"
        sheet.write_text('version: "1.0"\nstyles:\n  faded: { opacity: 0.5 }\n', encoding="utf-8")
        self.parent["stylesheets"] = [sheet.name]
        self.sms["classes"] = ["faded"]
        result = self.resolve()
        sms = result["structure"]["children"][1]
        self.assertEqual(result["schema_version"], "1.3.0")
        self.assertEqual(sms["style"]["opacity"], 0.5)
        self.assertEqual(sms["component_events"]["checked_changed"], self.route)

    def test_empty_payload_and_optional_enum(self):
        source = self.child["events"]["checked_changed"]["payload"]
        source["mode"] = dict(type="enum", description="Mode", enum_values=["auto", "manual"])
        self.child_path.write_text(json.dumps(self.child), encoding="utf-8")
        self.parent["events"]["email_enabled_changed"]["payload"] = {}
        self.email["component_events"]["checked_changed"]["payload"] = {}
        target = self.parent["events"]["sms_enabled_changed"]["payload"]
        target["ref"] = dict(type="enum", description="Mode", enum_values=["auto", "manual"])
        self.route["payload"] = {"ref": "mode"}
        del target["enabled"]
        self.resolve()
        self.assertEqual(len(collect(self.root)), 2)
        target["ref"]["enum_values"] = ["auto"]
        self.resolve()
        with self.assertRaisesRegex(ValueError, "unsupported values"):
            collect(self.root)

    def test_parent_contract_errors(self):
        for binding, message in [
            ({"event": "missing", "payload": {}}, "Unknown event"),
            ({"event": "sms_enabled_changed", "payload": {}}, "Missing required event payload"),
            ({"event": "sms_enabled_changed", "payload": {"other": "checked"}}, "Unknown event payload"),
            ({"event": "sms_enabled_changed", "payload": {"enabled": {"ref": "event.checked"}}},
             "Schema validation failed"),
        ]:
            with self.subTest(binding=binding), self.assertRaisesRegex(ValueError, message):
                self.sms["component_events"]["checked_changed"] = binding
                self.resolve()

    def test_component_requires_current_schema_version(self):
        del self.parent["schema_version"]
        with self.assertRaisesRegex(ValueError, "schema_version"):
            self.resolve()
        self.parent["schema_version"] = "0.0.0"
        with self.assertRaisesRegex(ValueError, "schema_version"):
            self.resolve()

    def test_event_bindings_require_component_node(self):
        self.parent["structure"]["component_events"] = {}
        with self.assertRaisesRegex(ValueError, "component_events"):
            self.resolve()

    def test_library_checks_child_event_and_payload(self):
        self.sms["component_events"]["missing"] = self.route
        self.route["payload"]["enabled"] = "missing_field"
        self.resolve()
        with self.assertRaises(ValueError) as error:
            collect(self.root)
        self.assertIn("sms_switch -> Switch", str(error.exception))
        self.assertIn("unknown child event missing", str(error.exception))
        self.assertIn("unknown child payload field missing_field", str(error.exception))

    def test_required_and_type_compatibility(self):
        source = self.child["events"]["checked_changed"]["payload"]["checked"]
        source.pop("required")
        self.child_path.write_text(json.dumps(self.child), encoding="utf-8")
        field = self.parent["events"]["sms_enabled_changed"]["payload"]["enabled"]
        field["type"] = "string"
        self.resolve()
        with self.assertRaises(ValueError) as error:
            collect(self.root)
        self.assertIn("optional field checked cannot supply required field enabled", str(error.exception))
        self.assertIn("expected string, got boolean", str(error.exception))


class LibraryTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.registry = self.root / "registry.yaml"

    def save(self, folder, name, child=None, bindings=None):
        spec = load_yaml(DEFAULT_LIBRARY / "layout/card/component.yaml")
        spec["component"]["name"] = name
        if child:
            spec["structure"]["children"].append({
                "id": "embedded", "kind": "component", "component": child,
                "component_properties": bindings or {},
            })
        path = self.root / "layout" / folder / "component.yaml"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(spec), encoding="utf-8")
        return path

    def cli(self, script, *args, expected=0):
        result = subprocess.run(
            [sys.executable, str(SKILL_SCRIPTS / script),
             "--root", str(self.root), *args],
            cwd=self.root, capture_output=True, text=True,
        )
        self.assertEqual(result.returncode, expected, result.stdout + result.stderr)
        return result.stderr

    def test_generator_is_stable_and_validation_read_only(self):
        self.save("parent", "Parent", "Child", {"padding": {"ref": "properties.gap"}})
        self.save("child", "Child")
        self.assertIn("missing", self.cli("validate_library.py", expected=1))
        self.assertFalse(self.registry.exists())
        self.cli("generate_registry.py")
        original = self.registry.read_bytes()
        self.cli("generate_registry.py")
        self.assertEqual(original, self.registry.read_bytes())
        self.cli("validate_library.py")
        self.save("other", "Other")
        self.assertIn("stale", self.cli("generate_registry.py", "--check", expected=1))
        self.assertIn("stale", self.cli("validate_library.py", expected=1))
        self.assertEqual(original, self.registry.read_bytes())

    def test_invalid_generation_preserves_registry(self):
        path = self.save("card", "Card")
        self.registry.write_bytes(b"previous index")
        path.write_text("component: {}\ncomponent: {}\n", encoding="utf-8")
        self.assertIn("Duplicate YAML key", self.cli("generate_registry.py", expected=1))
        self.assertEqual(self.registry.read_bytes(), b"previous index")

    def test_metadata_round_trip_and_optional_fields(self):
        path = self.save("card", "Card")
        spec = load_yaml(path)
        meta = spec["component"]
        del meta["category"]
        meta["description"] = 'A: # "quoted"\n\U0001f4a1 \u8a2d\u5b9a\u2028line'
        meta["tags"] = ["true", "2026-01-01", "a: b", "#heading"]
        path.write_text(yaml.safe_dump(spec, allow_unicode=True), encoding="utf-8")
        entries = collect(self.root)
        self.registry.write_text(render_registry(entries), encoding="utf-8")
        self.assertEqual(load_yaml(self.registry)["components"], [dict(
            meta, path="layout/card/component.yaml", category="layout"
        )])

    def test_empty_or_misplaced_library(self):
        with self.assertRaisesRegex(ValueError, "No component.yaml"):
            collect(self.root)
        (self.root / "component.yaml").write_text("{}", encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "expected <category>"):
            collect(self.root)

    def test_category_and_duplicate_name(self):
        self.save("one", "Card")
        path = self.save("two", "Card")
        spec = load_yaml(path)
        spec["component"]["category"] = "inputs"
        path.write_text(json.dumps(spec), encoding="utf-8")
        with self.assertRaises(ValueError) as error:
            collect(self.root)
        self.assertIn("duplicate component", str(error.exception))
        self.assertIn("component.category", str(error.exception))

    def test_schema_and_local_semantics(self):
        bad = self.save("bad", "Bad")
        bad.write_text("{}", encoding="utf-8")
        self.save("parent", "Parent", "Child", {"gap": {"ref": "properties.missing"}})
        with self.assertRaises(ValueError) as error:
            collect(self.root)
        self.assertIn("Schema validation failed", str(error.exception))
        self.assertIn("Unknown properties field", str(error.exception))

    def test_unknown_component(self):
        self.save("parent", "Parent", "Missing")
        with self.assertRaisesRegex(ValueError, "Parent.embedded -> Missing: unknown component"):
            collect(self.root)

    def test_dependency_cycle(self):
        self.save("parent", "Parent", "Child")
        self.save("child", "Child", "Parent")
        with self.assertRaisesRegex(ValueError, "Circular component dependency"):
            collect(self.root)

    def test_child_property_checks(self):
        path = self.save("child", "Child")
        spec = load_yaml(path)
        spec["properties"]["gap"]["required"] = True
        path.write_text(json.dumps(spec), encoding="utf-8")
        self.save("parent", "Parent", "Child", {
            "unknown": True, "corner_radius": -1, "padding": {"ref": "properties.background_color"}
        })
        with self.assertRaises(ValueError) as error:
            collect(self.root)
        for message in ("missing required property gap", "unknown property unknown",
                        "corner_radius", "expected length, got color"):
            self.assertIn(message, str(error.exception))


if __name__ == "__main__":
    unittest.main()
