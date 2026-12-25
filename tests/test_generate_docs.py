"""Run with python -m unittest discover -s tests -p test_generate_docs.py."""

import io
import json
import posixpath
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
import zipfile
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
from urllib.parse import urljoin

from scripts import generate_docs as docs


class ReferenceTests(unittest.TestCase):
    def setUp(self):
        self.schema = json.loads(docs.SCHEMA.read_text(encoding="utf-8"))
        self.catalog = json.loads(docs.TRANSLATIONS.read_text(encoding="utf-8"))
        self.en = docs.Reference(self.schema, self.catalog, False)
        self.zh = docs.Reference(self.schema, self.catalog, True)

    def test_both_languages_cover_all_definitions_and_fields(self):
        for ref in (self.en, self.zh):
            pages = dict(ref.render())
            self.assertFalse(ref.missing)
            index = pages["zh-TW/index.md" if ref.zh else "index.md"]
            for field in self.schema["properties"]:
                self.assertIn(f"| `{field}` |", index)
            for name, definition in self.schema["$defs"].items():
                path = f"reference/{ref.pages[name]}.md"
                page = pages["zh-TW/" + path if ref.zh else path]
                self.assertIn(f"## {name}\n", page)
                for key in definition.get("properties", {}):
                    self.assertIn(f"| `{key}` |", page)

    def test_first_component_from_empty_project(self):
        # Follow the listings in order, including the initial file before it is replaced.
        def listings(ref):
            return re.findall(r"```yaml\n(.*?)\n```", "\n".join(ref.tutorial()), re.S)

        steps = listings(self.en)
        self.assertEqual(steps, listings(self.zh))
        manifest, first, sheet, light, row, panel = steps
        with tempfile.TemporaryDirectory() as directory:
            project = Path(directory) / "my-ui"

            def write(name, text):
                path = project / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(text + "\n", encoding="utf-8")
                return path

            write("cfuc-ui-project.yaml", manifest)
            child = write(docs.TUTORIAL_ROW, first)
            self.assertEqual(docs.Preview(child).build()["root"], "PreferenceRow")
            write("ui/styles/stylesheet.yaml", sheet)
            write("ui/themes/light.yaml", light)
            write(docs.TUTORIAL_ROW, row)
            for script in ("generate_registry.py", "validate_library.py"):
                subprocess.run([sys.executable, docs.ROOT / docs.SKILL / "scripts" / script,
                                "--project", project], check=True, stdout=subprocess.PIPE)
            self.assertIn("Switch", docs.Preview(child).build()["specs"])
            model = docs.Preview(write(docs.TUTORIAL_PANEL, panel)).build()
            self.assertEqual(model["root"], "NotificationPanel")
            self.assertEqual(model["themes"]["light"]["Switch"]["tokens"]["track_on"]["value"], "#006A60")
            self.assertEqual(model["specs"]["NotificationPanel"]["structure"]["layout"]["padding"], 16)
            self.assertEqual(docs.load_yaml(project / "ui/components/registry.yaml"),
                             docs.load_yaml(docs.TUTORIAL / "ui/components/registry.yaml"))

    def test_navigation_and_relative_links(self):
        pages = dict(self.en.render()) | dict(self.zh.render())
        config = (docs.DOCS_DIR / "zensical.toml").read_text(encoding="utf-8")
        self.assertCountEqual(re.findall(r'"([^"]+\.md)"', config), pages)
        for path, source in pages.items():
            links = re.findall(r'\]\(([^)]+)\)', source)
            self.assertNotRegex(source, r'(?m)^\[(English|繁體中文)\]\(')
            for link in links:
                file, _, anchor = link.partition("#")
                dest = posixpath.normpath(posixpath.join(posixpath.dirname(path), file)) if file else path
                self.assertIn(dest, pages)
                if anchor:
                    self.assertIn(anchor, [docs.anchor(h) for h in re.findall(r"^## (.+)$", pages[dest], re.M)])

    def test_native_language_selector(self):
        exe = shutil.which("zensical", path=str(Path(sys.executable).parent)) or shutil.which("zensical")
        if not exe:
            self.skipTest("Install requirements-docs.txt for the Zensical integration test")
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory).resolve()
            project = root / "docs"
            site = root / "build/docs"
            shutil.copytree(docs.DOCS_DIR / "overrides", project / "overrides")
            shutil.copytree(docs.CONTENT_DIR / "javascripts", project / "content/javascripts")
            shutil.copytree(docs.CONTENT_DIR / "stylesheets", project / "content/stylesheets")
            dist = root / "build/examples/react/dist"
            (dist / "assets").mkdir(parents=True)
            (dist / "index.html").write_text('<script src="./assets/app.js"></script>', encoding="utf-8")
            (dist / "assets/app.js").write_text('console.log("Example Project")', encoding="utf-8")
            with patch.object(subprocess, "call", return_value=0):
                self.assertEqual(docs.export_react(root), 0)
            docs.generate(self.schema, self.catalog, project / "content")
            config = (docs.DOCS_DIR / "zensical.toml").read_text(encoding="utf-8")
            for base in ("http://localhost:8000/", "https://example.github.io/test-project/"):
                header = "[project]" if "localhost" in base else f'[project]\nsite_url = "{base}"'
                (project / "zensical.toml").write_text(config.replace("[project]", header, 1), encoding="utf-8")
                if site.exists():
                    (site / "stale.html").touch()
                self.assertEqual(docs.build_site(exe, root), 0)
                self.assertFalse((site / "stale.html").exists())
                self.assertFalse((project / "site").exists())
                self.assertTrue((site / "javascripts/language.js").is_file())
                for asset in ("index.html", "assets/app.js"):
                    self.assertEqual((site / "examples/react" / asset).read_bytes(), (dist / asset).read_bytes())
                for path, _ in self.en.render():
                    chapter = "" if path == "index.md" else path.removesuffix(".md") + "/"
                    headings = []
                    for lang, prefix in (("en", ""), ("zh-TW", "zh-TW/")):
                        url = base + prefix + chapter
                        html = (site / prefix / chapter / "index.html").read_text(encoding="utf-8")
                        with self.subTest(url=url):
                            self.assertIn(f'<html lang="{lang}"', html)
                            self.assertNotIn('data-md-component="tabs"', html)
                            self.assertIn("javascripts/language.js", html)
                            if chapter in ("", "assets/components/"):
                                link = re.search(r'<a [^>]*href="([^"]*examples/react/)"', html)
                                self.assertIsNotNone(link)
                                self.assertEqual(urljoin(url, link[1]), base + "examples/react/")
                            if path.startswith("tutorial/"):
                                with zipfile.ZipFile(site / "gallery/first-component.zip") as archive:
                                    self.assertCountEqual(archive.namelist(), ["my-ui/" + p for p in docs.TUTORIAL_FILES])
                                    for name in docs.TUTORIAL_FILES:
                                        self.assertEqual(archive.read("my-ui/" + name), (docs.TUTORIAL / name).read_bytes())
                            if path.startswith(("assets/", "tutorial/")):
                                links = re.findall(r'(?:src|href)="([^"]*gallery/[^"]+)"', html)
                                self.assertTrue(links)
                                for link in links:
                                    self.assertTrue(urljoin(url, link).startswith(base + "gallery/"), link)
                                    self.assertTrue((site / prefix / chapter / link).is_file(), link)
                                for frame in re.findall(r'<iframe [^>]*src="([^"]+)"', html):
                                    preview = (site / prefix / chapter / frame).read_text(encoding="utf-8")
                                    data = re.search(r'id="snapshot">(.+?)</script>', preview)
                                    self.assertIsNotNone(data)
                                    model = json.loads(data[1])
                                    self.assertIn(model["root"], model["specs"])
                            for tag in ("a", "link"):
                                links = re.findall(fr'<{tag} [^>]*href="([^"]*)" hreflang="([^"]+)"', html)
                                self.assertEqual({code: urljoin(url, href) for href, code in links},
                                                 {"en": base + chapter, "zh-TW": base + "zh-TW/" + chapter})
                            headings.append(re.findall(r'<h[1-6] id="([^"]+)"', html))
                    self.assertEqual(headings[0], headings[1], path)

    def test_failed_build_preserves_existing_site(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory).resolve()
            index = root / "build/docs/index.html"
            index.parent.mkdir(parents=True)
            index.write_text("previous", encoding="utf-8")
            with patch.object(subprocess, "call", return_value=1):
                self.assertEqual(docs.build_site("zensical", root), 1)
            with patch.object(subprocess, "call", return_value=0):
                with self.assertRaisesRegex(ValueError, "Missing or empty"):
                    docs.build_site("zensical", root)
            self.assertEqual(index.read_text(encoding="utf-8"), "previous")

    def test_schema_update_and_check_mode(self):
        with tempfile.TemporaryDirectory() as directory, redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO()):
            out = Path(directory)
            self.assertEqual(docs.generate(self.schema, self.catalog, out), 0)
            self.schema["$defs"]["layout"]["properties"]["sample_size"] = {
                "type": "integer", "minimum": 2, "description": "New example"
            }
            self.assertEqual(docs.generate(self.schema, self.catalog, out, check=True), 1)
            self.assertNotIn("sample_size", (out / "reference/structure.md").read_text(encoding="utf-8"))
            self.assertEqual(docs.generate(self.schema, self.catalog, out), 0)
            self.assertEqual(docs.generate(self.schema, self.catalog, out, check=True), 0)
            for prefix in ("", "zh-TW"):
                content = (out / prefix / "reference/structure.md").read_text(encoding="utf-8")
                self.assertIn("sample_size", content)
                self.assertIn("New example", content)

    def test_conditional_and_nested_constraints(self):
        pages = dict(self.en.render())
        self.assertIn("`kind` = `image` | require `asset`", pages["reference/structure.md"])
        self.assertIn("`integer` · min `100` · max `900`", pages["reference/appearance.md"])
        self.assertIn("`args` min items `3`, max items `3`", pages["reference/expressions.md"])
        self.assertIn("### `set_state`", pages["reference/behavior.md"])

    def test_preview_watches_both_sources(self):
        with patch.object(docs, "export_gallery"), patch.object(docs.subprocess, "Popen") as process, \
                patch.object(docs.time, "sleep"), \
                patch.object(docs, "regenerate") as regenerate, patch.object(docs, "SCHEMA") as schema, \
                patch.object(docs, "TRANSLATIONS") as catalog:
            server = process.return_value.__enter__.return_value
            server.poll.side_effect = [None, None, None, 0, 0]
            server.returncode = 0
            schema.stat.side_effect = [SimpleNamespace(st_mtime_ns=i) for i in (1, 2, 2, 2)]
            catalog.stat.side_effect = [SimpleNamespace(st_mtime_ns=i) for i in (1, 1, 2, 2)]
            self.assertEqual(docs.preview("zensical"), 0)
            process.assert_called_once_with(["zensical", "serve"], cwd=docs.ROOT / "docs")
            self.assertEqual(regenerate.call_count, 2)
