"""Shared project discovery and resource paths for the skill's command-line tools."""

import json
from dataclasses import dataclass
from pathlib import Path, PureWindowsPath

ASSETS = Path(__file__).resolve().parents[1] / "assets"
CONFIG = "cfuc-ui-project.yaml"
MODES = ("light", "dark")


def contained(base, name):
    """Keep registry entries and namespaced resources inside their own directory."""
    relative = PureWindowsPath(name)
    if not relative.parts or relative.anchor or ".." in relative.parts or ":" in name:
        raise ValueError(f"Invalid resource path under {base}: {name}")
    path = base.joinpath(*relative.parts).resolve()
    if not path.is_relative_to(base):
        raise ValueError(f"Path outside {base}: {name}")
    return path


def project_path(start, explicit=None, watch=None):
    if explicit is not None:
        path = explicit.resolve()
        return path / CONFIG if path.is_dir() else path
    start = start.resolve()
    for directory in (start, *start.parents):
        path = directory / CONFIG
        if watch:
            watch(path)
        if path.is_file():
            return path


@dataclass(frozen=True)
class Project:
    components: Path
    styles: Path
    icons: Path
    themes: Path

    def resource(self, name, *allowed):
        kind, _, child = name.removeprefix("@project/").partition("/")
        if kind not in allowed or not child:
            raise ValueError(f"Expected @project/ resource in {allowed}: {name}")
        return contained(getattr(self, kind), child)

    def palette(self, mode):
        return contained(self.themes, f"{mode}.yaml")


def load_project(start, read, explicit=None, watch=None):
    path = project_path(start, explicit, watch)
    if path is None:
        return None

    from jsonschema import Draft202012Validator

    data = read(path)
    schema = json.loads((ASSETS / "cfuc-ui-project.schema.json").read_text(encoding="utf8"))
    error = next(Draft202012Validator(schema).iter_errors(data), None)
    if error:
        raise ValueError(f"{path} {error.json_path}: {error.message}")
    directories = {}
    for name, field in schema["properties"].items():
        if name == "version":
            continue
        directory = contained(path.parent, data.get(name, field["default"]))
        if directory.exists() and not directory.is_dir():
            raise ValueError(f"{path}: expected directory for {name}: {directory}")
        directories[name] = directory
    if directories["components"] == ASSETS / "components":
        raise ValueError(f"{path}: project components must be separate from the standard library")
    return Project(**directories)


def check_assets(value, project, watch=None):
    """Check reserved asset URIs after expansion, including bindings and list data."""
    if isinstance(value, dict):
        for child in value.values():
            check_assets(child, project, watch)
    elif isinstance(value, list):
        for child in value:
            check_assets(child, project, watch)
    elif isinstance(value, str) and (value.startswith("@project/") or (project and value.startswith("@/icons/"))):
        if value.startswith("@project/"):
            if not project:
                raise ValueError(f"{value} requires {CONFIG}")
            path = project.resource(value, "icons")
        else:
            path = contained(ASSETS / "icons", value.removeprefix("@/icons/"))
        if watch:
            watch(path)
        if not path.is_file():
            raise ValueError(f"Missing asset {value}: {path}")
