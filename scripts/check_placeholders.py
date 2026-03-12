#!/usr/bin/env python3
from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

# Intentionally include sitemap.xml so CI blocks placeholder host from shipping.
FILES = [
    ROOT / "robots.txt",
    ROOT / "sitemap.xml",
    *sorted(ROOT.glob("*.html")),
]

BLOCKED = [
    "yourdomain.com",
]


def main() -> int:
    failures: list[str] = []

    for path in FILES:
        if not path.exists():
            continue
        text = path.read_text(encoding="utf-8")
        for marker in BLOCKED:
            if marker in text:
                failures.append(f"{path.name}: contains placeholder '{marker}'")

    if failures:
        for item in failures:
            print(f"PLACEHOLDER_FAIL {item}", file=sys.stderr)
        return 1

    print("PLACEHOLDER_OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
