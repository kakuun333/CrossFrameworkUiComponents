"""End-to-end checks for portable stylesheet compilation."""

import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

from jsonschema import Draft202012Validator

SKILL = Path(__file__).resolve().parents[1] / "skills/cross-framework-ui-components"
ASSETS = SKILL / "assets"
sys.path.insert(0, str(SKILL / "scripts"))
from component_library import collect
from validate_spec import load_yaml, schema_validator, validate_spec

sys.path.pop(0)


class StylesheetTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.validator = schema_validator()

    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        shutil.copytree(ASSETS / "styles", self.root / "styles")
        self.source = self.root / "styles/example/component.yaml"
        self.dark = self.root / "styles/themes/dark.yaml"
        self.spec = load_yaml(self.source)
        self.sheet = self.root / "styles/stylesheet.yaml"
        self.tokens = self.root / "styles/tokens.yaml"

    @staticmethod
    def write(path, data):
        path.write_text(json.dumps(data), encoding="utf8")

    def resolve(self, **options):
        self.write(self.source, self.spec)
        return validate_spec(self.source, self.validator, **options)

    def test_schemas_and_bundled_themes(self):
        for path in ASSETS.glob("*.schema.json"):
            Draft202012Validator.check_schema(json.loads(path.read_text(encoding="utf8")))
        for path in [ASSETS / "component.template.yaml", *(ASSETS / "components").rglob("component.yaml")]:
            raw = load_yaml(path)
            light = validate_spec(path, self.validator)
            if "stylesheets" not in raw:
                self.assertEqual(light, raw)
                continue
            dark = validate_spec(path, self.validator, theme=self.dark)
            for spec in (light, dark):
                self.assertNotIn("stylesheets", spec)
                self.assertNotIn("$color_", json.dumps(spec))
                self.assertEqual(spec["behavior"], raw["behavior"])
            if raw["component"]["name"] == "Card":
                self.assertEqual(light["tokens"]["elevated"]["value"], "#F7F2FA")
                self.assertEqual(dark["tokens"]["elevated"]["value"], "#1D1B20")
                self.assertEqual(light["tokens"]["filled"]["value"], "#E6E0E9")
                self.assertEqual(dark["tokens"]["outline"]["value"], "#49454F")
            elif raw["component"]["name"] == "Snackbar":
                self.assertEqual(light["tokens"]["surface"]["value"], "#322F35")
                self.assertEqual(dark["tokens"]["surface"]["value"], "#E6E0E9")
                self.assertEqual(light["tokens"]["action"]["value"], "#D0BCFF")
                self.assertEqual(dark["tokens"]["action"]["value"], "#6750A4")
            elif raw["component"]["name"] == "ExtendedFab":
                self.assertEqual(light["tokens"]["container"]["value"], "#EADDFF")
                self.assertEqual(light["tokens"]["ink"]["value"], "#4F378B")
                self.assertEqual(dark["tokens"]["container"]["value"], "#4F378B")
                self.assertEqual(dark["tokens"]["ink"]["value"], "#EADDFF")
            elif raw["component"]["name"] == "Divider":
                self.assertEqual(light["tokens"]["color"]["value"], "#CAC4D0")
                self.assertEqual(dark["tokens"]["color"]["value"], "#49454F")
            elif raw["component"]["name"] == "Badge":
                self.assertEqual(light["tokens"]["container"]["value"], "#B3261E")
                self.assertEqual(dark["tokens"]["container"]["value"], "#F2B8B5")
            else:
                if raw["component"]["name"] == "ProgressIndicator":
                    self.assertEqual(light["tokens"]["track"]["value"], "#E8DEF8")
                    self.assertEqual(dark["tokens"]["track"]["value"], "#4A4458")
                key = {"Switch": "track_on", "LoadingIndicator": "indicator"}.get(raw["component"]["name"], "primary")
                self.assertEqual(light["tokens"][key]["value"], "#6750A4")
                self.assertEqual(dark["tokens"][key]["value"], "#D0BCFF")

    def test_shared_color_bindings_require_color_tokens(self):
        for value in ("$radius_medium", "$missing"):
            self.spec["tokens"]["ink"] = {"type": "color", "value": value, "description": "Ink"}
            with self.assertRaisesRegex(ValueError, "Unknown color token"):
                self.resolve()

    def test_theme_alias_and_inheritance(self):
        light = self.resolve()["structure"]
        dark = self.resolve(theme=self.dark)["structure"]
        self.assertEqual(light["style"]["background_color"], "#6750A4")
        self.assertEqual(dark["style"]["background_color"], "#D0BCFF")
        self.assertEqual(dark["style"]["corner_radius"], 10)
        self.assertEqual(dark["layout"]["padding"], dict(left=16, right=16, top=0, bottom=0))
        self.assertEqual(dark["children"][0]["style"]["typography"], dict(
            color="#381E72", font_size=14, font_weight=600, font_family="Inter", line_height=20))
        self.assertNotIn("classes", dark)

    def test_cli_from_another_directory_and_round_trip(self):
        overrides = self.root / "override.yaml"
        self.write(overrides, {"button": {"style": {"opacity": 0.7}}})
        result = subprocess.run(
            [sys.executable, SKILL / "scripts/validate_spec.py", self.source, "--theme", self.dark,
             "--resolve", "--overrides", overrides], cwd=self.root, text=True, capture_output=True,
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        resolved = json.loads(result.stdout)
        self.assertEqual(resolved["schema_version"], "1.3.0")
        self.assertNotIn("stylesheets", resolved)
        self.assertNotIn("theme", resolved)
        self.assertEqual(resolved["structure"]["style"]["background_color"], "#D0BCFF")
        self.write(self.root / "expanded.yaml", resolved)
        shutil.rmtree(self.root / "styles")
        self.assertEqual(validate_spec(self.root / "expanded.yaml", self.validator), resolved)

    def test_multiple_sheets_cascade_and_inline(self):
        self.write(self.root / "styles/example/extra.yaml", {
            "version": "1.0", "tokens": "../tokens.yaml",
            "styles": {"accent": {"extends": "button_base", "corner_radius": 4, "opacity": 0.8}},
        })
        self.spec["stylesheets"].append("extra.yaml")
        node = self.spec["structure"]
        node["classes"].append("accent")
        style = self.resolve()["structure"]["style"]
        self.assertEqual(style["corner_radius"], 4)
        self.assertEqual(style["opacity"], 1)
        node["classes"].reverse()
        self.assertEqual(self.resolve()["structure"]["style"]["corner_radius"], 10)

    def test_states_motion_and_consumer_priority(self):
        spec = self.resolve(overrides={"button": {"style": {"opacity": 0.8}}})
        states = sorted(spec["variants"], key=lambda item: item["priority"])
        self.assertEqual([v["name"] for v in states], ["hovered", "pressed", "disabled", "external_overrides"])
        self.assertEqual(states[0]["when"], {"ref": "state.hovered"})
        self.assertEqual(states[1]["overrides"][0]["style"]["background_color"], "#493478")
        self.assertEqual(states[2]["when"], {"ref": "properties.disabled"})
        self.assertEqual(states[2]["overrides"][0]["style"], dict(
            background_color="#6750A4", opacity=0.5, cursor="not_allowed"))
        self.assertIs(states[3]["when"], True)
        self.assertEqual(states[3]["overrides"][0]["style"]["opacity"], 0.8)
        self.assertEqual(spec["animations"], [dict(
            target="button", properties=["style.background_color"], duration_ms=100,
            easing="ease_out", respect_reduced_motion=True)])

    def test_fast_springs_in_stylesheet(self):
        sheet = load_yaml(self.sheet)
        motion = sheet["styles"]["button_primary"]["transitions"]
        motion["scale"] = {"duration": 320, "easing": "expressive_fast_spatial"}
        motion["background_color"] = {"duration": 160, "easing": "expressive_fast_effects"}
        sheet["styles"]["button_primary"].setdefault("style", {})["scale"] = 1
        self.write(self.sheet, sheet)
        self.assertEqual({a["properties"][0]: a["easing"] for a in self.resolve()["animations"]},
                         {"style.scale": "expressive_fast_spatial",
                          "style.background_color": "expressive_fast_effects"})

    def test_existing_variant_and_animation(self):
        self.spec["variants"] = [dict(
            name="hovered", description="Hover", when={"ref": "state.hovered"}, priority=5,
            overrides=[dict(target="button", style={"opacity": 0.9})])]
        self.spec["animations"] = [dict(
            target="button", properties=["style.background_color"], duration_ms=200, easing="linear")]
        spec = self.resolve()
        hover, = [item for item in spec["variants"] if item["name"] == "hovered"]
        self.assertEqual(hover["priority"], 5)
        self.assertEqual(hover["overrides"], [dict(
            target="button", style={"opacity": 0.9, "background_color": "#594391"})])
        self.assertEqual(spec["animations"], self.spec["animations"])

    def test_library_validates_expanded_nodes(self):
        path = self.root / "components/actions/themed-button/component.yaml"
        path.parent.mkdir(parents=True)
        self.spec.update(stylesheets=["../../../styles/stylesheet.yaml"], theme="../../../styles/themes/dark.yaml")
        self.write(path, self.spec)
        self.assertEqual(collect(self.root / "components")[0]["name"], "ThemedButton")
        self.spec["structure"]["classes"] = ["missing"]
        self.write(path, self.spec)
        with self.assertRaisesRegex(ValueError, "unknown class"):
            collect(self.root / "components")

    def test_classes_work_across_components(self):
        # Apply the same focus cue to two different contracts without changing their behavior.
        self.write(self.sheet, {"version": "1.0", "tokens": "tokens.yaml", "styles": {
            "focus_ring": {"states": {"focused": {"border_color": "$accent"}}},
        }})
        for folder in ("actions/button", "inputs/switch"):
            with self.subTest(folder=folder):
                self.spec = load_yaml(ASSETS / "components" / folder / "component.yaml")
                self.spec["stylesheets"] = ["../stylesheet.yaml"]
                self.spec["structure"]["classes"] = ["focus_ring"]
                spec = self.resolve(theme=self.dark)
                focus = next(v for v in spec["variants"] if v["name"] == "focused")
                ring = next(o for o in focus["overrides"] if o["target"] == spec["structure"]["id"])
                self.assertEqual(ring["style"]["border_color"], "#D0BCFF")
                self.assertEqual(spec["behavior"], self.spec["behavior"])

    def test_duplicate_names_and_missing_files(self):
        self.spec["stylesheets"].append("another.yaml")
        with self.assertRaises(FileNotFoundError):
            self.resolve()
        extra = self.source.parent / "another.yaml"
        self.write(extra, {"version": "1.0", "styles": {"card": {"opacity": 1}}})
        with self.assertRaisesRegex(ValueError, "duplicate class"):
            self.resolve()
        self.write(extra, {"version": "1.0", "tokens": "extra.yaml", "styles": {"one": {"opacity": 1}}})
        self.write(extra.parent / "extra.yaml", load_yaml(self.tokens))
        with self.assertRaisesRegex(ValueError, "duplicate token"):
            self.resolve()

    def test_invalid_rules(self):
        for patch, message in [
            ({"extends": "button_primary"}, "Circular class"),
            ({"extends": "missing"}, "unknown class"),
            ({"background_color": "$missing"}, "Unknown token"),
            ({"height": "$duration_fast"}, "expects length"),
            ({"opacity": 2}, "opacity"),
            ({"states": {"missing": {"opacity": 0.5}}}, "matching boolean"),
            ({"transitions": {"missing": {"duration": 10, "easing": "linear"}}}, "Unknown node property"),
            ({"unknown_key": 123}, "unknown_key"),
        ]:
            with self.subTest(patch=patch):
                sheet = load_yaml(ASSETS / "styles/stylesheet.yaml")
                sheet["styles"]["button_base"].update(patch)
                self.write(self.sheet, sheet)
                with self.assertRaisesRegex(ValueError, message):
                    self.resolve()

    def test_invalid_themes_and_tokens(self):
        for patch, message in [
            ({"missing": 1}, "Unknown theme"),
            ({"accent": "blue"}, "accent"),
            ({"accent": "$color_primary"}, "Circular token"),
            ({"accent": "$duration_fast"}, "expected color"),
            ({"duration_fast": -1}, "duration"),
            ({"duration_fast": "$missing"}, "unknown token"),
        ]:
            with self.subTest(patch=patch):
                self.write(self.dark, dict(name="Bad", tokens=patch))
                with self.assertRaisesRegex(ValueError, message):
                    self.resolve(theme=self.dark)
        tokens = load_yaml(self.tokens)
        tokens["tokens"]["accent"]["value"] = "$color_primary"
        self.write(self.tokens, tokens)
        with self.assertRaisesRegex(ValueError, "Circular token"):
            self.resolve()

    def test_invalid_style_usage(self):
        with self.assertRaisesRegex(ValueError, "Unknown node"):
            self.resolve(overrides={"ghost": {"style": {"opacity": 0.2}}})
        del self.spec["stylesheets"], self.spec["theme"]
        with self.assertRaisesRegex(ValueError, "require stylesheets"):
            self.resolve()
