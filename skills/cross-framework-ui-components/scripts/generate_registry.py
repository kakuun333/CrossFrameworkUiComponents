#!/usr/bin/env python3
"""Generate the component registry from validated library contracts."""

from component_library import run


if __name__ == "__main__":
    raise SystemExit(run(__doc__, generate=True))
