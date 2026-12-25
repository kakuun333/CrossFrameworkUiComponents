"""Integration checks for project discovery, cross-library contracts and preview."""

import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

SKILL = Path(__file__).resolve().parents[1] / "skills/cross-framework-ui-components"
SCRIPTS = SKILL / "scripts"
EXAMPLE = SKILL / "assets/examples/project-library"
sys.path.insert(0, str(SCRIPTS))

from component_library import DEFAULT_LIBRARY, collect, render_registry
from preview import Preview
from cfuc_ui_project import load_project
from validate_spec import load_yaml


class ProjectTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.work = Path(temp.name).resolve()
        self.root = shutil.copytree(EXAMPLE, self.work / "my app")
        self.config = self.root / "cfuc-ui-project.yaml"
        self.ui = self.root / "ui"
        self.library = self.ui / "components"
        self.registry = self.library / "registry.yaml"
        self.screen = self.ui / "screens/settings/component.yaml"
        self.panel = self.library / "layout/project-settings/component.yaml"
        self.heading = self.library / "layout/project-heading/component.yaml"

    def cli(self, script, *args, cwd=None, expected=0):
        result = subprocess.run([sys.executable, "-X", "utf8", SCRIPTS / script, *args],
                                cwd=cwd or self.work, capture_output=True, encoding="utf8")
        self.assertEqual(result.returncode, expected, result.stdout + result.stderr)
        self.assertNotIn("Traceback", result.stderr)
        return result.stderr if expected else result.stdout

    def model(self, preview):
        data = json.loads(preview.snapshot()[1])
        self.assertIsNone(data["error"])
        return data["model"]

    def test_discovery_ignores_unrelated_ui_project_files(self):
        # A different tool may own this generic filename closer to the screen.
        (self.screen.parent / "ui-project.yaml").write_text("other_tool: true\n", encoding="utf8")
        project = load_project(self.screen.parent, load_yaml)
        self.assertEqual(project.components, self.library)
        self.assertEqual(project, load_project(self.work, load_yaml, self.root))
        self.assertEqual(project, load_project(self.work, load_yaml, self.config))

    def test_project_index_and_resolution_from_another_directory(self):
        standard = DEFAULT_LIBRARY / "registry.yaml"
        before = standard.read_bytes()
        self.registry.unlink()
        self.cli("generate_registry.py", cwd=self.screen.parent)
        self.assertEqual(self.registry.read_bytes(), (EXAMPLE / "ui/components/registry.yaml").read_bytes())
        self.assertEqual([item["name"] for item in load_yaml(self.registry)["components"]],
                         ["ProjectHeading", "ProjectSettings"])
        self.cli("validate_library.py", "--project", self.config)
        self.cli("generate_registry.py", "--project", self.root, "--check")
        self.assertEqual(before, standard.read_bytes())
        self.cli("validate_spec.py", self.screen)
        external = self.work / "outside.yaml"
        shutil.copyfile(self.heading, external)
        self.assertIn("cfuc-ui-project.yaml", self.cli("validate_spec.py", external, expected=1))
        expanded = json.loads(self.cli("validate_spec.py", external, "--project", self.root,
                                       "--theme", self.ui / "themes/dark.yaml", "--resolve"))
        self.assertEqual(expanded["tokens"]["ink"]["value"], "#79D7C9")
        self.assertNotIn("stylesheets", expanded)

    def test_custom_directories_and_preview(self):
        self.ui.rename(self.root / "res")
        self.config.write_text(self.config.read_text(encoding="utf8").replace("ui/", "res/"), encoding="utf8")
        preview = Preview(self.root / "res/screens/settings/component.yaml")
        model = self.model(preview)
        self.assertEqual(set(model["specs"]), {"SettingsScreen", "ProjectSettings", "ProjectHeading", "Button"})
        for mode, color in [("light", "#006A60"), ("dark", "#79D7C9")]:
            specs = model["themes"][mode]
            self.assertEqual(specs["ProjectHeading"]["tokens"]["ink"]["value"], color)
            self.assertEqual(specs["Button"]["tokens"]["primary"]["value"], color)
            self.assertEqual(model["surfaces"][mode]["color-primary"], color)
        self.assertEqual(preview.image("ProjectHeading", "@project/icons/workspace.svg")[1],
                         (self.root / "res/icons/workspace.svg").read_bytes())
        self.assertEqual(preview.image("SettingsScreen", "@/icons/settings.svg")[1],
                         (SKILL / "assets/icons/settings.svg").read_bytes())
        for source in ("@project/styles/workspace.svg", "@project/icons/../icons/workspace.svg",
                       "@project/icons/C:/workspace.svg"):
            self.assertIsNone(preview.image("ProjectHeading", source))

    def test_config_and_missing_assets_reload(self):
        preview = Preview(self.screen)
        original = self.model(preview)
        self.config.write_text('version: "1.0"\nicons: brand\n', encoding="utf8")
        failed = json.loads(preview.snapshot()[1])
        self.assertIn("workspace.svg", failed["error"])
        self.assertEqual(original, failed["model"])
        self.assertIsNotNone(preview.image("ProjectHeading", "@project/icons/workspace.svg"))
        (self.ui / "icons").rename(self.root / "brand")
        self.assertEqual(self.model(preview), original)
        dark = self.ui / "themes/dark.yaml"
        dark.unlink()
        self.assertNotEqual(self.model(preview)["themes"]["dark"], original["themes"]["dark"])
        dark.write_text('name: Alternate\ntokens: {accent: "#ABCDEF"}\n', encoding="utf8")
        self.assertEqual(self.model(preview)["themes"]["dark"]["Button"]["tokens"]["primary"]["value"],
                         "#ABCDEF")

    def test_failed_cross_library_check_preserves_index(self):
        before = self.registry.read_bytes()
        self.panel.write_text(self.panel.read_text(encoding="utf8").replace("activated:", "missing:"),
                              encoding="utf8")
        for script, args in [("generate_registry.py", ["--root", self.library]),
                             ("validate_spec.py", [self.screen])]:
            self.assertIn("unknown child event missing", self.cli(script, *args, expected=1))
        self.assertEqual(before, self.registry.read_bytes())
        self.assertIn("unknown child event missing", json.loads(Preview(self.screen).snapshot()[1])["error"])

    def test_project_name_precedence_and_stale_index(self):
        button = self.library / "actions/button/component.yaml"
        button.parent.mkdir(parents=True)
        data = load_yaml(DEFAULT_LIBRARY / "actions/button/component.yaml")
        data["component"]["version"] = "9.0.0"
        button.write_text(json.dumps(data), encoding="utf8")
        self.registry.write_text(render_registry(collect(self.library)), encoding="utf8")
        preview = Preview(self.screen)
        model = self.model(preview)
        self.assertEqual(model["specs"]["Button"]["component"]["version"], "9.0.0")
        data["component"]["version"] = "9.0.1"
        button.write_text(json.dumps(data), encoding="utf8")
        self.assertIn("version differs", json.loads(preview.snapshot()[1])["error"])
        self.assertIn("version differs", self.cli("validate_spec.py", self.screen, expected=1))

    def test_invalid_configuration_and_registry_paths(self):
        for field in ('version: "2.0"', 'version: "1.0"\nicons: ../secret',
                      'version: "1.0"\nicons: C:/secret', 'version: "1.0"\nstyle: ui/styles',
                      'version: "1.0"\nicons: ui/icons\nicons: duplicate'):
            with self.subTest(field=field):
                self.config.write_text(field, encoding="utf8")
                with self.assertRaisesRegex(ValueError, "cfuc-ui-project.yaml"):
                    load_project(self.screen.parent, load_yaml)
        self.config.write_text('version: "1.0"\n', encoding="utf8")
        self.registry.write_text(self.registry.read_text(encoding="utf8").replace(
            "layout/project-settings/component.yaml", "../screens/settings/component.yaml"), encoding="utf8")
        self.assertIn("Invalid resource path", json.loads(Preview(self.screen).snapshot()[1])["error"])
