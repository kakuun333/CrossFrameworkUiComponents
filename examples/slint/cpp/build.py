import argparse
import os
from pathlib import Path
import platform
import re
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
# Standalone downloads use the parent directory as their workspace.
WORKSPACE = ROOT.parents[2] if ROOT.as_posix().endswith("/examples/slint/cpp") else ROOT.parent
BUILD = WORKSPACE / "build/examples/slint/cpp"

CONFIGS = {"debug": "Debug", "release": "Release", "rel-with-deb-info": "RelWithDebInfo",
           "min-size-rel": "MinSizeRel"}
SLINT = ROOT / "dependencies/slint"
# For copies downloaded without the parent repository's Git metadata.
REVISION = "1c70a2ec4787f7a3e8f278faa15f2637b70807b1"


def prepare_slint(run, force):
    source = SLINT / "api/cpp/CMakeLists.txt"
    if source.is_file() and not force:
        return
    # A standalone copy may also live inside an unrelated Git checkout.
    tracked = subprocess.run(
        ["git", "ls-files", "--stage", "--", "dependencies/slint"],
        cwd=ROOT, text=True, capture_output=True,
    )
    if tracked.stdout.startswith("160000 "):
        run("git", "submodule", "update", "--init", "--recursive", "--", "dependencies/slint")
    else:
        if not (SLINT / ".git").exists():
            if SLINT.exists() and any(SLINT.iterdir()):
                raise RuntimeError(f"Expected an empty directory for Slint at {SLINT}")
            run("git", "init", str(SLINT))
        git = ("git", "-C", str(SLINT))
        run(*git, "fetch", "--depth=1", "https://github.com/slint-ui/slint.git", REVISION)
        run(*git, "checkout", "--detach", REVISION)
        run(*git, "submodule", "update", "--init", "--recursive")


def setup_msvc(env, run):
    if shutil.which("cl") and env.get("INCLUDE") and env.get("LIB"):
        return
    vswhere = Path(env.get("ProgramFiles(x86)", "C:/Program Files (x86)")) / "Microsoft Visual Studio/Installer/vswhere.exe"
    vs = run(str(vswhere), "-latest", "-products", "*", "-requires",
             "Microsoft.VisualStudio.Component.VC.Tools.x86.x64", "-property", "installationPath",
             capture=True).strip()
    if not vs:
        raise RuntimeError("Install Visual Studio x64 C++ build tools.")
    setup = Path(vs) / "VC/Auxiliary/Build/vcvars64.bat"
    variables = run(env["COMSPEC"], "/u", "/d", "/c", "call", str(setup), ">nul", "&&", "set", capture=True, encoding="utf-16-le")
    for line in variables.splitlines():
        key, sep, value = line.partition("=")
        if sep and key:
            env[key.upper()] = value


def execute(args):
    env = os.environ.copy()
    if args.non_interactive:
        env["GIT_TERMINAL_PROMPT"] = "0"

    def run(*cmd, capture=False, encoding=None):
        if args.verbose:
            print("+", *cmd, flush=True)
        return subprocess.run(
            cmd, cwd=ROOT, check=True, text=True, encoding=encoding, env=env,
            stdin=subprocess.DEVNULL if args.non_interactive else None,
            stdout=subprocess.PIPE if capture else None,
        ).stdout

    for tool in ("cmake", "rustc", "cargo"):
        if not shutil.which(tool):
            raise RuntimeError(f"Slint C++ requires {tool} on PATH")
    prepare_slint(run, args.force_install)
    generator = args.generator or env.get("CMAKE_GENERATOR") or ("Ninja Multi-Config" if shutil.which("ninja") else None)
    config = CONFIGS[args.config]
    arch = platform.machine().lower()
    host = Path(platform.system().lower()) / ("x64" if arch in ("amd64", "x86_64") else arch)
    output = BUILD / host
    folder = re.sub("[^a-z0-9]+", "-", (generator or "default").lower())
    build = BUILD / "cmake" / host / folder
    options = []
    if generator:
        options.extend(["-G", generator])
    multi = generator.startswith(("Visual Studio", "Xcode", "Ninja Multi-Config")) if generator else os.name == "nt"
    if not multi:
        build /= args.config
        options.append(f"-DCMAKE_BUILD_TYPE={config}")
    else:
        options.append("-DCMAKE_CONFIGURATION_TYPES=" + ";".join(CONFIGS.values()))
    if os.name == "nt" and generator and generator.startswith("Ninja"):
        setup_msvc(env, run)
        options.extend(["-DCMAKE_C_COMPILER=cl", "-DCMAKE_CXX_COMPILER=cl"])
    if args.corrosion:
        options.append(f"-DFETCHCONTENT_SOURCE_DIR_CORROSION:PATH={args.corrosion.resolve()}")
    run("cmake", "-S", ROOT, "-B", build, *options, f"-DSLINT_EXAMPLE_OUTPUT_DIR:PATH={output}",
        "-DSLINT_FEATURE_TESTING=ON", "-DSLINT_FEATURE_RENDERER_SOFTWARE=ON",
        "-DSLINT_FEATURE_BACKEND_WINIT=ON")
    if os.name == "nt":
        env["CARGO_BUILD_BUILD_DIR"] = str(BUILD / "cargo")
    testing = args.action in ("test", "build-and-test")
    targets = [] if args.action == "test" else ["SlintExample"]
    if testing:
        targets.append("SlintExampleTests")
    run("cmake", "--build", build, "--config", config, "--target", *targets)
    if testing:
        run("ctest", "--test-dir", build, "-C", config, "-R", "^SlintExample[.](Startup|Settings|ExtendedFab|SnackbarTimer)$",
            "--no-tests=error", "--output-on-failure")
    if args.action == "run":
        run(output / args.config / ("SlintExample.exe" if os.name == "nt" else "SlintExample"))


def main():
    parser = argparse.ArgumentParser(description="Example Project (Slint C++)")
    actions = ("build", "run", "clean", "rebuild", "test", "build-and-test")
    parser.add_argument("action", nargs="?", choices=actions)
    parser.add_argument("--config", choices=CONFIGS, default="debug", help="CMake configuration (default: debug)")
    parser.add_argument("--verbose", action="store_true", help="Print commands before running them")
    parser.add_argument("--non-interactive", action="store_true", help="Require an action and disable stdin")
    parser.add_argument("--force-install", action="store_true", help="Update the Slint checkout")
    parser.add_argument("--generator", help="CMake generator, e.g. Ninja or Xcode")
    parser.add_argument("--corrosion", type=Path, help="Local Corrosion source directory")
    args = parser.parse_args()
    if not args.action:
        if args.non_interactive:
            parser.error("an action is required with --non-interactive")
        print("Select an action:\n")
        for i, action in enumerate(actions, 1):
            print(f"  {i}. {action.replace('-', ' ').title()}")
        print("  0. Exit\n")
        while True:
            try:
                choice = input("Select an option: ").strip()
            except EOFError:
                return
            if choice == "0":
                return
            if choice in ("1", "2", "3", "4", "5", "6"):
                args.action = actions[int(choice) - 1]
                break

    if args.action in ("clean", "rebuild") and BUILD.exists():
        if BUILD.resolve() != BUILD:
            raise RuntimeError(f"Refusing to clean linked directory {BUILD}")
        shutil.rmtree(BUILD)
    if args.action != "clean":
        execute(args)


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as error:
        print(error, file=sys.stderr)
        sys.exit(error.returncode)
    except (OSError, RuntimeError) as error:
        sys.exit(str(error))
    except KeyboardInterrupt:
        sys.exit(130)
