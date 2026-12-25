"""Exercise the native sync CLI without an installed Godot or an existing project."""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SCRIPTS))
from adapters.godot.gdextension_cpp import contract, literal
from native_sync import resolve
from validate_spec import load_yaml


class SyncTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        (self.root / "cfuc-ui-project.yaml").write_text('version: "1.0"\n', encoding="utf8")
        self.output = self.root / "Generated/CFUC"

    def cli(self, *args, status=0):
        result = subprocess.run(
            [sys.executable, "-B", "-X", "utf8", str(SCRIPTS / "sync.py"),
             "--framework", "godot-gdextension-cpp", "--project", str(self.root), *args],
            capture_output=True, encoding="utf8")
        self.assertEqual(result.returncode, status, result.stderr + result.stdout)
        return result

    def test_write_check_dry_run(self):
        args = ("--component", "Switch", "--theme", "@/styles/themes/dark.yaml")
        self.cli(*args, "--dry-run")
        self.cli(*args, "--check", status=1)
        self.assertFalse(self.output.exists())
        report = json.loads(self.cli(*args, "--report").stdout)
        self.assertEqual(list(report["components"]), ["Switch"])
        self.assertIn("@/icons/check.svg", report["assets"])
        src = self.output / "CfucSwitch.inc"
        before = src.read_bytes()
        self.assertIn(b'ADD_SIGNAL(godot::MethodInfo("checked_changed"', before)
        self.assertIn(b'godot::Variant::BOOL, "checked"', before)
        self.cli(*args, "--check")
        src.write_bytes(b"stale")
        self.cli(*args, "--check", status=1)
        self.assertEqual(src.read_bytes(), b"stale")
        self.cli(*args)
        self.assertEqual(src.read_bytes(), before)

    def test_reject_unsafe_output(self):
        self.cli("--component", "Button", "--output", "../outside", status=2)
        self.output.mkdir(parents=True)
        src = self.output / "CfucButton.inc"
        src.write_bytes(b"handwritten")
        self.cli("--component", "Button", status=2)
        self.assertEqual(src.read_bytes(), b"handwritten")

    def test_dependency_validation(self):
        graph = resolve(self.root, ["Switch"], extra={"Switch": ["Button", "Button"]})
        self.assertEqual(list(graph.specs), ["Button", "Switch"])
        with self.assertRaises(ValueError):
            resolve(self.root, ["Switch"], extra={"Switch": ["Missing"]})
        with self.assertRaises(ValueError):
            resolve(self.root, ["Switch"], extra={"Switch": ["Switch"]})
        self.cli("--component", "Unknown", status=2)
        self.assertFalse(self.output.exists())

    def test_all_standard_contracts(self):
        registry = load_yaml(SCRIPTS.parent / "assets/components/registry.yaml")
        names = [entry["name"] for entry in registry["components"]]
        graph = resolve(self.root, names)
        self.assertEqual(set(graph.specs), set(names))
        for name, spec in graph.specs.items():
            with self.subTest(component=name):
                code = contract(spec, "Cfuc" + name)
                self.assertEqual(code.count("ADD_PROPERTY("), len(spec["properties"]))
                self.assertEqual(code.count("ADD_SIGNAL("), len(spec["events"]))

    def test_host_mapping(self):
        spec = resolve(self.root, ["Switch"]).specs["Switch"]
        code = contract(spec, "MySwitch", inherited=["disabled"])
        self.assertNotIn("InputDisabled", code)
        self.assertIn("&MySwitch::SetChecked", code)
        self.assertTrue(literal('日本語 "test"').isascii())
        with self.assertRaises(ValueError):
            contract(spec, "Invalid-Class")
        with self.assertRaises(ValueError):
            contract(spec, "MySwitch", aliases={"checked": "disabled"})


if __name__ == "__main__":
    unittest.main()
