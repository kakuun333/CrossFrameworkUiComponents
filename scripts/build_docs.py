"""Prepare the repository environment and build or preview the documentation."""

import argparse
import os
from pathlib import Path
import subprocess
import sys
import venv

SCRIPTS = Path(__file__).resolve().parent
ROOT = SCRIPTS.parent


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", nargs="?", choices=("preview", "build"))
    parser.add_argument("--non-interactive", action="store_true")
    parser.add_argument("--verbose", action="store_true")
    args = parser.parse_args()
    if not args.action:
        if args.non_interactive:
            parser.error("an action is required with --non-interactive")
        print("1. Preview with live reload (default)\n2. Build static site\n0. Exit")
        while True:
            try:
                choice = input("Select an option [1]: ").strip()
            except EOFError:
                return
            if choice == "0":
                return
            if choice in ("", "1", "2"):
                args.action = "build" if choice == "2" else "preview"
                break

    env = ROOT / ".venv"
    python = env / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    if not python.is_file():
        venv.create(env, with_pip=True)

    def run(*cmd):
        if args.verbose:
            print("+", python, *cmd, flush=True)
        subprocess.run([python, *cmd], cwd=ROOT, check=True,
                       stdin=subprocess.DEVNULL if args.non_interactive else None)

    run("-c", "import sys; sys.exit(0 if sys.version_info >= (3, 10) else 'Requires Python 3.10+')")
    run("-m", "pip", "install", "--disable-pip-version-check", "--require-virtualenv",
        "--no-input", "-r", SCRIPTS / "requirements-docs.txt")
    run("-u", SCRIPTS / "generate_docs.py", "--serve" if args.action == "preview" else "--build")


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as error:
        sys.exit(error.returncode)
    except OSError as error:
        sys.exit(str(error))
    except KeyboardInterrupt:
        sys.exit(130)
