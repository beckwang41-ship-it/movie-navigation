#!/usr/bin/env python3
from __future__ import annotations

import argparse
import html
import json
import re
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import List

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"
DATA_FILE = DATA_DIR / "resources.json"

PAGES = [
    "app.html",
    "dianshiju.html",
    "dianzishu.html",
    "dongman.html",
    "jilupian.html",
    "manhua.html",
    "tiyu.html",
    "yingshi.html",
    "zimu.html",
]

MARKER_START = "<!-- GENERATED:RESOURCE-SECTIONS:START -->"
MARKER_END = "<!-- GENERATED:RESOURCE-SECTIONS:END -->"

SECTION_RE = re.compile(r'<div class="section-bar" id="([^"]+)">([^<]+)</div>')
CARD_RE = re.compile(
    r'<div class="resource-card">\s*'
    r'<div class="resource-icon">(.*?)</div>\s*'
    r'<div class="resource-name">(.*?)</div>\s*'
    r'<div class="resource-desc">(.*?)</div>\s*'
    r'<div class="resource-tags">(.*?)</div>\s*'
    r'<a\s+[^>]*href="(.*?)"[^>]*class="btn-visit"[^>]*>立即访问</a>\s*'
    r'</div>',
    re.S,
)
TAG_RE = re.compile(r'<span\b[^>]*class="tag"[^>]*>(.*?)</span>', re.S)


@dataclass
class Card:
    icon: str
    name: str
    desc: str
    tags: List[str]
    href: str


@dataclass
class Section:
    section_id: str
    title: str
    cards: List[Card]


def _clean_text(value: str) -> str:
    # Collapse whitespace introduced by formatted HTML while keeping content intact.
    return html.unescape(re.sub(r"\s+", " ", value).strip())


def _read_page_text(page_name: str, from_git_head: bool) -> str:
    if not from_git_head:
        return (ROOT / page_name).read_text(encoding="utf-8")

    proc = subprocess.run(
        ["git", "-C", str(ROOT), "show", f"HEAD:{page_name}"],
        capture_output=True,
        text=True,
        check=False,
    )
    if proc.returncode != 0:
        raise RuntimeError(f"failed to read HEAD:{page_name}: {proc.stderr.strip()}")
    return proc.stdout


def extract_sections(html_text: str, page_name: str) -> List[Section]:
    matches = list(SECTION_RE.finditer(html_text))
    hot_index = next((i for i, m in enumerate(matches) if m.group(1) == "hot"), None)
    if hot_index is None:
        raise ValueError(f"{page_name}: missing hot section")

    sections: List[Section] = []
    for idx in range(hot_index):
        section_match = matches[idx]
        next_section_match = matches[idx + 1]
        section_id = section_match.group(1)
        title = _clean_text(section_match.group(2))
        chunk = html_text[section_match.end():next_section_match.start()]

        cards: List[Card] = []
        for card_match in CARD_RE.finditer(chunk):
            tags_html = card_match.group(4)
            tags = [_clean_text(t.group(1)) for t in TAG_RE.finditer(tags_html)]
            cards.append(
                Card(
                    icon=_clean_text(card_match.group(1)),
                    name=_clean_text(card_match.group(2)),
                    desc=_clean_text(card_match.group(3)),
                    tags=tags,
                    href=html.unescape(card_match.group(5).strip()),
                )
            )

        if not cards:
            raise ValueError(f"{page_name}: section '{section_id}' has no cards")

        sections.append(Section(section_id=section_id, title=title, cards=cards))

    return sections


def extract_all(from_git_head: bool = False) -> dict:
    pages_data: dict = {}
    for page_name in PAGES:
        page_text = _read_page_text(page_name, from_git_head)
        page_sections = extract_sections(page_text, page_name)
        pages_data[page_name] = {
            "sections": [
                {
                    "id": section.section_id,
                    "title": section.title,
                    "cards": [
                        {
                            "icon": card.icon,
                            "name": card.name,
                            "desc": card.desc,
                            "tags": card.tags,
                            "href": card.href,
                        }
                        for card in section.cards
                    ],
                }
                for section in page_sections
            ]
        }

    return {"pages": pages_data}


def build_sections_html(sections: list[dict], indent: str) -> str:
    lines: list[str] = []
    for section in sections:
        section_id = html.escape(section["id"], quote=True)
        section_title = html.escape(section["title"])
        lines.append(f'{indent}<div class="section-bar" id="{section_id}">{section_title}</div>')
        lines.append(f'{indent}<div class="resource-grid">')

        for card in section["cards"]:
            icon = html.escape(card["icon"])
            name = html.escape(card["name"])
            desc = html.escape(card["desc"])
            href = html.escape(card["href"], quote=True)
            tags = "".join(f'<span class="tag">{html.escape(tag)}</span>' for tag in card["tags"])

            lines.append(f'{indent}    <div class="resource-card">')
            lines.append(f'{indent}        <div class="resource-icon">{icon}</div>')
            lines.append(f'{indent}        <div class="resource-name">{name}</div>')
            lines.append(f'{indent}        <div class="resource-desc">{desc}</div>')
            lines.append(f'{indent}        <div class="resource-tags">{tags}</div>')
            lines.append(
                f'{indent}        <a href="{href}" target="_blank" rel="noopener noreferrer" class="btn-visit">立即访问</a>'
            )
            lines.append(f'{indent}    </div>')

        lines.append(f'{indent}</div>')
        lines.append("")

    return "\n".join(lines).rstrip()


def infer_insert_bounds(page_text: str, page_name: str) -> tuple[int, int, str]:
    matches = list(SECTION_RE.finditer(page_text))
    hot_index = next((i for i, m in enumerate(matches) if m.group(1) == "hot"), None)
    if hot_index is None or hot_index == 0:
        raise ValueError(f"{page_name}: cannot locate non-hot sections")

    start = matches[0].start()
    end = matches[hot_index].start()
    line_start = page_text.rfind("\n", 0, start) + 1
    indent = page_text[line_start:start]
    return start, end, indent


def render_page(page_text: str, sections: list[dict], page_name: str) -> str:
    marker_pattern = re.compile(
        rf'(?P<indent>[ \t]*){re.escape(MARKER_START)}\n(?P<body>.*?)(?P=indent){re.escape(MARKER_END)}',
        re.S,
    )
    marker_match = marker_pattern.search(page_text)

    if marker_match:
        indent = marker_match.group("indent")
        replacement = (
            f"{indent}{MARKER_START}\n"
            f"{build_sections_html(sections, indent)}\n"
            f"{indent}{MARKER_END}"
        )
        return marker_pattern.sub(replacement, page_text, count=1)

    start, end, indent = infer_insert_bounds(page_text, page_name)
    generated = (
        f"{indent}{MARKER_START}\n"
        f"{build_sections_html(sections, indent)}\n"
        f"{indent}{MARKER_END}\n\n"
    )
    return page_text[:start] + generated + page_text[end:]


def run_render(check: bool = False) -> int:
    if not DATA_FILE.exists():
        print(f"Missing data file: {DATA_FILE}", file=sys.stderr)
        return 1

    payload = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    pages_data = payload.get("pages", {})
    failed = False

    for page_name in PAGES:
        if page_name not in pages_data:
            print(f"Missing page data for {page_name}", file=sys.stderr)
            failed = True
            continue

        page_path = ROOT / page_name
        before = page_path.read_text(encoding="utf-8")
        after = render_page(before, pages_data[page_name]["sections"], page_name)

        if check:
            if before != after:
                print(f"OUT_OF_SYNC {page_name}")
                failed = True
        else:
            if before != after:
                page_path.write_text(after, encoding="utf-8")
                print(f"UPDATED {page_name}")

    return 1 if failed else 0


def run_extract(from_git_head: bool = False) -> int:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    data = extract_all(from_git_head=from_git_head)
    DATA_FILE.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"WROTE {DATA_FILE}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Sync resource sections between HTML pages and JSON data")
    subparsers = parser.add_subparsers(dest="command", required=True)

    extract_parser = subparsers.add_parser("extract", help="Extract section/card data from HTML pages into data/resources.json")
    extract_parser.add_argument(
        "--from-git-head",
        action="store_true",
        help="Extract from git HEAD version of pages instead of working tree",
    )

    render_parser = subparsers.add_parser("render", help="Render resource sections from data/resources.json into HTML pages")
    render_parser.add_argument("--check", action="store_true", help="Do not write files; fail if any page is out of sync")

    args = parser.parse_args()

    if args.command == "extract":
        return run_extract(from_git_head=args.from_git_head)
    if args.command == "render":
        return run_render(check=args.check)

    parser.print_help()
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
