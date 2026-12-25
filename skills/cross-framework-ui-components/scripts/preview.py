#!/usr/bin/env python3
"""Preview a component in a browser and reload its YAML dependencies on save."""

import argparse
import json
import sys
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from importlib import import_module
from pathlib import Path, PureWindowsPath
from threading import Lock
from urllib.parse import unquote

if __package__:
    from .styles import PALETTES, STANDARD_SHEET, relative, Styles
    from .cfuc_ui_project import CONFIG, load_project
    from .component_library import DEFAULT_LIBRARY, dependency_errors, expand_dependencies, project_libraries
    from .validate_spec import load_yaml, schema_validator, validate_spec
else:
    from styles import PALETTES, STANDARD_SHEET, relative, Styles
    from cfuc_ui_project import CONFIG, load_project
    from component_library import DEFAULT_LIBRARY, dependency_errors, expand_dependencies, project_libraries
    from validate_spec import load_yaml, schema_validator, validate_spec

UI = Path(__file__).resolve().with_name("preview")
IMAGE_TYPES = {
    ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
    ".gif": "image/gif", ".webp": "image/webp", ".avif": "image/avif",
    ".svg": "image/svg+xml",
    ".mp4": "video/mp4", ".webm": "video/webm",
}
FILES = {
    "/": ("index.html", "text/html"),
    "/preview.css": ("preview.css", "text/css"),
    "/lists.css": ("lists.css", "text/css"),
    "/listReorder.js": ("listReorder.js", "text/javascript"),
    "/grid-view.css": ("grid-view.css", "text/css"),
    "/gridView.js": ("gridView.js", "text/javascript"),
    "/scrollbar.css": ("scrollbar.css", "text/css"),
    "/scrollbar.js": ("scrollbar.js", "text/javascript"),
    "/timePicker.js": ("timePicker.js", "text/javascript"),
    "/time-picker.css": ("time-picker.css", "text/css"),
    "/preview.js": ("preview.js", "text/javascript"),
    "/carousel.js": ("carousel.js", "text/javascript"),
    "/progressIndicator.js": ("progressIndicator.js", "text/javascript"),
    "/datePicker.js": ("datePicker.js", "text/javascript"),
    "/date-picker.css": ("date-picker.css", "text/css"),
    "/loadingIndicator.js": ("loadingIndicator.js", "text/javascript"),
    "/buttonGroup.js": ("buttonGroup.js", "text/javascript"),
    "/button-group.css": ("button-group.css", "text/css"),
    "/carousel.css": ("carousel.css", "text/css"),
    "/render.js": ("render.js", "text/javascript"),
    "/bottomSheet.js": ("bottomSheet.js", "text/javascript"),
}


def stamp(path):
    try:
        info = path.stat()
        return info.st_mtime_ns, info.st_size, info.st_ino
    except OSError:
        return None


class Preview:
    """Cache one validated graph. Each read registers a file, even on failure."""

    def __init__(self, source, theme=None, library=None, project=None):
        self.source = source.resolve()
        self.theme = theme.resolve() if theme else None
        self.library = library.resolve() if library else None
        self.project_path = project
        self.project = None
        self.validator = schema_validator()
        self.lock = Lock()
        self.files = {}
        self.version = 0
        self.good = None
        self.directories = {}

    def watch(self, path):
        self.files[path] = stamp(path)

    def read(self, path):
        self.watch(path)
        return load_yaml(path)

    def build(self):
        project = load_project(self.source.parent, self.read, self.project_path, self.watch)
        libraries = project_libraries(project, self.watch) if project else [DEFAULT_LIBRARY]
        if self.library:
            libraries.insert(0, self.library)
        elif not project:
            local = next((p for p in self.source.parents if (p / "registry.yaml").is_file()), None)
            if local and local != DEFAULT_LIBRARY:
                libraries.append(local)
        themes = PALETTES.copy()
        selected = "system"
        requested = self.theme
        source = self.read(self.source)
        if not requested and source.get("theme"):
            default = relative(self.source, source["theme"], project)
            if default != themes["light"]:
                requested = default
        if requested:
            selected = next((key for key, path in themes.items()
                             if path == requested or (project and project.palette(key) == requested)), "custom")
            themes[selected] = requested
        variants = {key: {} for key in themes}
        surfaces = {}
        directories = {}

        def visit(path):
            try:
                raw = source if path == self.source else self.read(path)
                sheets = [relative(path, ref, project) for ref in raw.get("stylesheets", [])]
                shared = STANDARD_SHEET in sheets
                # A project may use its own token namespace. Only apply built-in palettes
                # to components that import the shared stylesheet.
                if shared:
                    for key, theme in themes.items():
                        variant = validate_spec(path, self.validator, loader=self.read,
                                                project=project, watch=self.watch, theme=theme)
                        variants[key][variant["component"]["name"]] = variant
                    spec = variants[selected if requested else "light"][raw["component"]["name"]]
                else:
                    spec = validate_spec(path, self.validator, loader=self.read, project=project, watch=self.watch,
                                         theme=self.theme if path == self.source and sheets else None)
            except Exception as error:
                raise ValueError(f"{path}\n{error}") from error
            directories[spec["component"]["name"]] = path.parent
            return spec

        spec = visit(self.source)
        root = spec["component"]["name"]
        specs = {root: spec}
        # Preview adapters instantiate these controls dynamically.
        extra = {"NavigationRail": ["Badge"], "IconButton": ["Tooltip"],
                 "FloatingActionButton": ["Tooltip"]}
        expand_dependencies(specs, libraries, visit, self.read, extra)
        errors = list(dependency_errors(specs, self.validator))
        if errors:
            raise ValueError("\n".join(errors))
        for key, theme in themes.items():
            if key == "custom" and not variants[key]:
                continue
            styles = Styles(self.validator, self.read, project, self.watch)
            styles.load([STANDARD_SHEET], theme)
            surfaces[key] = {name.replace("_", "-"): value for name, value in styles.values.items()
                             if name.startswith("color_") and styles.tokens[name]["type"] == "color"}
        self.project = project
        self.directories = directories
        return {"root": root, "specs": specs, "themes": variants, "surfaces": surfaces,
                "selected": selected}

    def image(self, owner, source):
        """Serve only component-local files, shared assets and configured project icons."""
        with self.lock:
            base = self.directories.get(owner)
            if base is None:
                return None
            if source.startswith("@project/"):
                if not self.project or not source.startswith("@project/icons/"):
                    return None
                base = self.project.icons
                source = source.removeprefix("@project/icons/")
            elif source.startswith("@/"):
                base = DEFAULT_LIBRARY.parent
                source = source[2:]
            relative = PureWindowsPath(source)
            if relative.anchor or ".." in relative.parts or ":" in source:
                return None
            try:
                path = base.joinpath(*relative.parts).resolve()
                mime = IMAGE_TYPES.get(path.suffix.lower())
                if not mime or not path.is_relative_to(base):
                    return None
                self.files[path] = stamp(path)
                if path.is_file():
                    return mime, path.read_bytes()
            except (ValueError, OSError, RuntimeError):
                return None

    def snapshot(self):
        with self.lock:
            if not self.version or any(stamp(p) != previous for p, previous in self.files.items()):
                self.files.clear()
                self.version += 1
                try:
                    self.good = self.build()
                    error = None
                except Exception as exc:
                    # An editor can briefly remove a file during an atomic save.
                    error = str(exc)
                self.data = json.dumps({"model": self.good, "error": error}).encode()
            return f'"{self.version}"', self.data


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.headers.get("Host") != f"127.0.0.1:{self.server.server_port}":
            self.send_error(403)
            return
        if self.path == "/favicon.ico":
            self.send_response(204)
            self.end_headers()
            return
        tag = None
        if self.path == "/preview.json":
            tag, data = self.server.preview.snapshot()
            if self.headers.get("If-None-Match") == tag:
                self.send_response(304)
                self.end_headers()
                return
            mime = "application/json"
        elif self.path in FILES:
            name, mime = FILES[self.path]
            data = (UI / name).read_bytes()
        elif self.path.startswith("/images/"):
            owner, _, source = self.path.removeprefix("/images/").partition("/")
            image = self.server.preview.image(owner, unquote(source))
            if image is None:
                self.send_error(404)
                return
            mime, data = image
        else:
            self.send_error(404)
            return
        self.send_response(200)
        if tag:
            self.send_header("ETag", tag)
        self.send_header("Content-Type", mime if mime.startswith(("image/", "video/")) else mime + "; charset=utf-8")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        policy = "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'"
        if mime.startswith("image/"):
            policy = "sandbox; default-src 'none'; style-src 'unsafe-inline'"
        self.send_header("Content-Security-Policy", policy)
        self.end_headers()
        self.wfile.write(data)

    def log_request(self, code="-", size="-"):
        if int(code) >= 400:
            super().log_request(code, size)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("component", type=Path, help="Path to the root component YAML")
    parser.add_argument("--theme", type=Path, help="Initial theme for the root and shared components")
    parser.add_argument("--project", type=Path, help=f"Project directory or {CONFIG}")
    parser.add_argument("--library", type=Path, help="Search this registry directory before assets/components")
    parser.add_argument("--port", type=int, default=0, help="Local port (default: automatically assigned)")
    parser.add_argument("--no-open", action="store_true", help="Print URL without opening a browser")
    args = parser.parse_args()
    if not args.component.is_file():
        parser.error(f"Component not found: {args.component}")
    # Both loaders import lazily. Check before opening the browser or binding a port.
    try:
        for module in ("jsonschema", "yaml"):
            import_module(module)
    except ImportError as exc:
        requirements = Path(__file__).resolve().with_name("requirements.txt")
        print(f"Cannot start preview: {exc}\nPython: {sys.executable}\n"
              "Install the preview dependencies in this Python environment:\n"
              f'python -m pip install -r "{requirements}"', file=sys.stderr)
        return 1
    try:
        with ThreadingHTTPServer(("127.0.0.1", args.port), Handler) as server:
            server.preview = Preview(args.component, args.theme, args.library, args.project)
            url = f"http://127.0.0.1:{server.server_port}/"
            print(f"Preview {url}  (Ctrl+C to stop)", flush=True)
            if not args.no_open:
                webbrowser.open(url)
            server.serve_forever()
    except KeyboardInterrupt:
        pass
    except (OSError, OverflowError, ImportError) as exc:
        print(f"Cannot start preview: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
