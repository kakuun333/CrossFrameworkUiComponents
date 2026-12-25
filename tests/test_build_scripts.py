"""Exercise standalone build interfaces without invoking framework toolchains."""

from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
EXAMPLES = ("examples/react/build.py", "examples/slint/cpp/build.py")


class BuildScriptTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.cwd = Path(temp.name)
        self.example = self.cwd / "standalone example"
        self.example.mkdir()

    def invoke(self, script, *args, answer=""):
        copy = shutil.copy(ROOT / script, self.example)
        return subprocess.run(
            [sys.executable, "-I", "-S", copy, *args], cwd=self.cwd,
            input=answer, capture_output=True, text=True,
        )

    def test_menu_and_non_interactive_mode(self):
        for script in (*EXAMPLES, "scripts/build_docs.py"):
            with self.subTest(script=script):
                result = self.invoke(script, answer="0\n")
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertIn("Select an option", result.stdout)
                result = self.invoke(script, "--non-interactive")
                self.assertEqual(result.returncode, 2)
                self.assertNotIn("Select an option", result.stdout)
                self.assertEqual(self.invoke(script, "--help").returncode, 0)

    def test_repository_clean_is_scoped_to_one_example(self):
        for script in EXAMPLES:
            with self.subTest(script=script):
                self.example = self.cwd / Path(script).parent
                self.example.mkdir(parents=True)
                local = self.example / "build"
                local.mkdir()
                output = self.cwd / "build/examples" / self.example.relative_to(self.cwd / "examples")
                output.mkdir(parents=True)
                other = self.cwd / "build/examples/other"
                other.mkdir(exist_ok=True)
                result = self.invoke(script, "clean", "--non-interactive")
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertFalse(output.exists())
                self.assertTrue(local.exists())
                self.assertTrue(other.exists())

    def test_standalone_clean_only_removes_own_output(self):
        other = self.cwd / "build"
        other.mkdir()
        for script in EXAMPLES:
            with self.subTest(script=script):
                output = other / "examples" / Path(script).parent.relative_to("examples")
                output.mkdir(parents=True)
                (output / "artifact").touch()
                result = self.invoke(script, "clean", "--config", "release", "--non-interactive", "--verbose")
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertFalse(output.exists())
                self.assertTrue(other.exists())
                self.assertEqual(self.invoke(script, answer="3\n").returncode, 0)

    def test_invalid_config_preserves_output(self):
        for script in EXAMPLES:
            with self.subTest(script=script):
                output = self.cwd / "build/examples" / Path(script).parent.relative_to("examples")
                output.mkdir(parents=True)
                result = self.invoke(script, "rebuild", "--config", "invalid")
                self.assertEqual(result.returncode, 2)
                self.assertTrue(output.exists())
