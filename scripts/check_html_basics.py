#!/usr/bin/env python3
from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HTML_FILES = sorted(ROOT.glob("*.html"))

REQUIREMENTS = [
    (re.compile(r"<!DOCTYPE html>", re.I), "missing doctype"),
    (re.compile(r"<html[^>]*\blang=\"zh-CN\"", re.I), "missing html lang=\"zh-CN\""),
    (re.compile(r"<meta[^>]*name=\"viewport\"", re.I), "missing viewport meta"),
    (re.compile(r"<title>.*?</title>", re.I | re.S), "missing title"),
    (re.compile(r"<main\b", re.I), "missing <main>"),
]


def count_matches(pattern: re.Pattern[str], text: str) -> int:
    return len(pattern.findall(text))


def main() -> int:
    failures: list[str] = []

    for path in HTML_FILES:
        text = path.read_text(encoding="utf-8")
        for pattern, message in REQUIREMENTS:
            if not pattern.search(text):
                failures.append(f"{path.name}: {message}")

        h1_count = count_matches(re.compile(r"<h1\b", re.I), text)
        if h1_count != 1:
            failures.append(f"{path.name}: expected exactly one <h1>, got {h1_count}")

        search_inputs = list(re.finditer(r'<input[^>]*id=\"site-search\"[^>]*>', text, re.I))
        for m in search_inputs:
            tag = m.group(0)
            if "aria-label=" not in tag:
                failures.append(f"{path.name}: site-search input missing aria-label")

        theme_btns = list(re.finditer(r'<button[^>]*class=\"theme-toggle\"[^>]*>', text, re.I))
        for m in theme_btns:
            tag = m.group(0)
            if "aria-label=" not in tag:
                failures.append(f"{path.name}: theme-toggle button missing aria-label")

    if failures:
        for item in failures:
            print(f"HTML_FAIL {item}", file=sys.stderr)
        return 1

    print(f"HTML_OK {len(HTML_FILES)} files")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
