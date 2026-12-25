import argparse
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
# Standalone downloads use the parent directory as their workspace.
WORKSPACE = ROOT.parents[1] if ROOT.as_posix().endswith("/examples/react") else ROOT.parent
BUILD = WORKSPACE / "build/examples/react"


def execute(args):
    env = os.environ.copy()
    if args.non_interactive:
        env["CI"] = "true"

    def run(*cmd, capture=False):
        if args.verbose:
            print("+", *cmd, flush=True)
        return subprocess.run(
            cmd, cwd=ROOT, check=True, text=True, env=env,
            stdin=subprocess.DEVNULL if args.non_interactive else None,
            stdout=subprocess.PIPE if capture else None,
        ).stdout

    npm = shutil.which("npm.cmd" if os.name == "nt" else "npm")
    if not npm or not shutil.which("node"):
        raise RuntimeError("Install Node.js and npm on PATH")
    version = run("node", "-p", "process.versions.node", capture=True).strip()
    major, minor = map(int, version.split(".")[:2])
    if not (major == 20 and minor >= 19 or (major, minor) >= (22, 12)):
        raise RuntimeError(f"Vite requires Node.js 20.19+ on 20.x or 22.12+, found {version}")

    stamp = ROOT / "node_modules/.example-dependencies"
    hashes = [hashlib.sha256((ROOT / name).read_bytes()).hexdigest().upper()
              for name in ("package.json", "package-lock.json")]
    fingerprint = ":".join([version, *hashes])
    if (args.force_install or not stamp.is_file() or stamp.read_text().strip() != fingerprint
            or not (stamp.parent / "vite/package.json").is_file()):
        run(npm, "ci", "--prefer-offline", "--no-audit", "--no-fund", "--include=dev")
        stamp.write_text(fingerprint, encoding="ascii")

    if args.action == "run":
        if args.config == "release":
            run(npm, "run", "build")
            run(npm, "run", "preview")
        else:
            run(npm, "run", "dev")
        return
    if args.action != "test":
        flags = ["--", "--sourcemap", "--minify=false"] if args.config == "debug" else []
        run(npm, "run", "build", *flags)
    if args.action in ("test", "build-and-test"):
        run(npm, "run", "verify", "--", "--install-browser")


def main():
    parser = argparse.ArgumentParser(description="Example Project (React)")
    actions = ("build", "run", "clean", "rebuild", "test", "build-and-test")
    parser.add_argument("action", nargs="?", choices=actions)
    parser.add_argument("--config", choices=("debug", "release"), default=None, help="Default: debug for run, release for build")
    parser.add_argument("--verbose", action="store_true", help="Print commands before running them")
    parser.add_argument("--non-interactive", action="store_true", help="Require an action and disable stdin")
    parser.add_argument("--force-install", action="store_true", help="Reinstall dependencies with npm ci")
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
