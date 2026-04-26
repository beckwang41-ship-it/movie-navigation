#!/usr/bin/env python3
from __future__ import annotations

import argparse
from collections import Counter
import concurrent.futures
import datetime as dt
import html
import json
import re
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable

ROOT = Path(__file__).resolve().parents[1]
HTML_FILES = sorted(ROOT.glob("*.html"))
A_HREF_RE = re.compile(r'<a\b[^>]*href="([^"]+)"', re.I)
ID_RE = re.compile(r'id="([^"]+)"')
RESOURCE_LINK_RE = re.compile(
    r'<div class="resource-card">\s*'
    r'<div class="resource-icon[^"]*".*?</div>\s*'
    r'<div class="resource-name">(.*?)</div>\s*'
    r'.*?'
    r'<a\s+[^>]*href="(.*?)"[^>]*class="btn-visit"[^>]*>立即访问</a>',
    re.S | re.I,
)

SOFT_PASS_CODES = {401, 403, 405, 429}
DEFAULT_HUMAN_REPORT = ROOT / "reports" / "link-check-report.md"
DEFAULT_USER_AGENT = "Mozilla/5.0 (compatible; LinkHealthBot/1.0)"
HAS_CURL = shutil.which("curl") is not None


@dataclass(frozen=True)
class LinkRef:
    source: Path
    href: str
    line: int
    title: str | None = None


@dataclass
class CheckResult:
    ok: bool
    code: int | None
    note: str


def collect_links() -> list[LinkRef]:
    refs: list[LinkRef] = []
    for html_file in HTML_FILES:
        content = html_file.read_text(encoding="utf-8")
        title_by_line: dict[int, str] = {}

        for m in RESOURCE_LINK_RE.finditer(content):
            raw_title = m.group(1)
            title = clean_text(raw_title)
            href_pos = m.start(2)
            href_line = content.count("\n", 0, href_pos) + 1
            if title:
                title_by_line[href_line] = title

        for match in A_HREF_RE.finditer(content):
            href = match.group(1).strip()
            line = content.count("\n", 0, match.start()) + 1
            refs.append(LinkRef(source=html_file, href=href, line=line, title=title_by_line.get(line)))
    return refs


def clean_text(value: str) -> str:
    without_tags = re.sub(r"<[^>]+>", "", value)
    return html.unescape(re.sub(r"\s+", " ", without_tags).strip())


def load_ids(path: Path) -> set[str]:
    content = path.read_text(encoding="utf-8")
    return {m.group(1) for m in ID_RE.finditer(content)}


def normalize_internal_target(source: Path, href: str) -> tuple[Path, str | None]:
    parsed = urllib.parse.urlsplit(href)
    rel_path = parsed.path
    fragment = parsed.fragment or None

    if rel_path.startswith("/"):
        target_path = (ROOT / rel_path.lstrip("/")).resolve()
    elif rel_path:
        target_path = (source.parent / rel_path).resolve()
    else:
        target_path = source.resolve()

    return target_path, fragment


def is_external(href: str) -> bool:
    return href.startswith("http://") or href.startswith("https://")


def is_skippable(href: str) -> bool:
    return href.startswith("mailto:") or href.startswith("tel:") or href.startswith("javascript:") or href.startswith("data:")


def check_internal(links: Iterable[LinkRef]) -> tuple[list[dict], int]:
    failures: list[dict] = []
    ids_cache: dict[Path, set[str]] = {}
    total_checked = 0

    for ref in links:
        href = ref.href
        if is_external(href) or is_skippable(href):
            continue

        total_checked += 1
        target_path, fragment = normalize_internal_target(ref.source, href)
        if not target_path.exists() or not target_path.is_file():
            failures.append(
                {
                    "type": "missing_file",
                    "source": str(ref.source.name),
                    "line": ref.line,
                    "href": href,
                    "message": f"target file not found: {target_path}",
                }
            )
            continue

        if fragment:
            if target_path not in ids_cache:
                ids_cache[target_path] = load_ids(target_path)
            if fragment not in ids_cache[target_path]:
                failures.append(
                    {
                        "type": "missing_anchor",
                        "source": str(ref.source.name),
                        "line": ref.line,
                        "href": href,
                        "message": f"anchor '#{fragment}' not found in {target_path.name}",
                    }
                )

    return failures, total_checked


def probe_url(url: str, timeout: float, retries: int, pause: float) -> CheckResult:
    req = urllib.request.Request(
        url,
        method="GET",
        headers={
            "User-Agent": DEFAULT_USER_AGENT,
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        },
    )

    last_note = ""
    for attempt in range(1, retries + 1):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                code = getattr(resp, "status", None) or resp.getcode()
                if code is None or code < 400:
                    return CheckResult(ok=True, code=code, note="ok")
                if code in SOFT_PASS_CODES:
                    return CheckResult(ok=True, code=code, note="soft-pass")
                return CheckResult(ok=False, code=code, note=f"http {code}")
        except urllib.error.HTTPError as err:
            if err.code in SOFT_PASS_CODES:
                return CheckResult(ok=True, code=err.code, note="soft-pass")
            last_note = f"http {err.code}"
        except Exception as err:  # noqa: BLE001
            last_note = f"{type(err).__name__}: {err}"
            if HAS_CURL and should_try_curl_fallback(last_note):
                fallback = probe_url_with_curl(url, timeout=timeout)
                if fallback.ok:
                    return fallback
                last_note = f"{last_note}; {compact_note(fallback.note, max_len=180)}"

        if attempt < retries:
            time.sleep(pause)

    return CheckResult(ok=False, code=None, note=last_note or "request failed")


def should_try_curl_fallback(note: str) -> bool:
    normalized = note.lower()
    markers = (
        "ssl",
        "certificate",
        "handshake",
        "remote end closed",
        "timed out",
        "connection reset",
        "tls",
    )
    return any(marker in normalized for marker in markers)


def probe_url_with_curl(url: str, timeout: float) -> CheckResult:
    if not HAS_CURL:
        return CheckResult(ok=False, code=None, note="curl unavailable")

    curl_timeout = str(max(1, int(round(timeout))))
    cmd = [
        "curl",
        "-L",
        "-sS",
        "-o",
        "/dev/null",
        "-w",
        "%{http_code}",
        "--connect-timeout",
        curl_timeout,
        "--max-time",
        curl_timeout,
        "-A",
        DEFAULT_USER_AGENT,
        url,
    ]

    proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    code_text = (proc.stdout or "").strip()
    code: int | None = None
    if code_text.isdigit():
        parsed = int(code_text)
        if parsed > 0:
            code = parsed

    if code is not None:
        if code < 400:
            return CheckResult(ok=True, code=code, note="ok(curl)")
        if code in SOFT_PASS_CODES:
            return CheckResult(ok=True, code=code, note="soft-pass(curl)")
        return CheckResult(ok=False, code=code, note=f"http {code} (curl)")

    stderr = (proc.stderr or "").strip()
    if stderr:
        stderr = compact_note(stderr)
    return CheckResult(ok=False, code=None, note=f"curl: {stderr or f'exit {proc.returncode}'}")


def compact_note(text: str, max_len: int = 140) -> str:
    # Keep report output readable by dropping verbose cURL guidance URLs.
    normalized = " ".join(text.split())
    normalized = normalized.replace("More details here: https://curl.se/docs/sslcerts.html", "")
    normalized = normalized.replace("To learn more about this situation and how to fix it, please visit the web page mentioned above.", "")
    normalized = normalized.strip(" ;")
    if len(normalized) <= max_len:
        return normalized
    return normalized[: max_len - 1].rstrip() + "…"


def classify_error(note: str) -> str:
    normalized = note.lower()
    if normalized.startswith("http "):
        code = normalized.split(" ", 2)[1]
        return f"HTTP {code}"
    if "certificate_verify_failed" in normalized or "ssl certificate problem" in normalized:
        return "SSL certificate invalid/expired"
    if "unexpected_eof_while_reading" in normalized or "ssl_error_syscall" in normalized:
        return "TLS handshake EOF/SYSCALL"
    if "tlsv1_alert_internal_error" in normalized:
        return "TLS internal error"
    if "timed out" in normalized:
        return "Timeout"
    if "remotedisconnected" in normalized or "protocol_error" in normalized:
        return "Remote closed connection"
    return compact_note(note, max_len=80)


def explain_error_cn(note: str) -> str:
    normalized = note.lower()

    if normalized.startswith("http "):
        code = normalized.split(" ", 2)[1]
        if code == "404":
            return "页面不存在（HTTP 404）"
        if code == "502":
            return "网关错误，目标站点异常（HTTP 502）"
        if code == "503":
            return "服务不可用，站点暂时不可访问（HTTP 503）"
        if code == "526":
            return "源站 SSL 证书校验失败（HTTP 526）"
        return f"站点返回异常状态码（HTTP {code}）"

    if "certificate_verify_failed" in normalized or "ssl certificate problem" in normalized:
        return "SSL 证书无效或已过期"
    if "unexpected_eof_while_reading" in normalized or "ssl_error_syscall" in normalized:
        return "TLS 握手被对端中断（常见于站点防护或配置异常）"
    if "tlsv1_alert_internal_error" in normalized:
        return "TLS 内部错误，握手失败"
    if "timed out" in normalized:
        return "请求超时（站点响应慢或网络受限）"
    if "remotedisconnected" in normalized or "protocol_error" in normalized:
        return "连接被对端主动关闭"
    return "连接失败（详见错误详情）"


def check_external(links: Iterable[LinkRef], workers: int, timeout: float, retries: int, pause: float) -> tuple[list[dict], list[dict], int]:
    grouped: dict[str, list[LinkRef]] = {}
    for ref in links:
        if is_external(ref.href):
            normalized = ref.href.split("#", 1)[0]
            grouped.setdefault(normalized, []).append(ref)

    failures: list[dict] = []
    passed: list[dict] = []

    with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, workers)) as pool:
        future_map = {
            pool.submit(probe_url, url, timeout, retries, pause): url
            for url in sorted(grouped.keys())
        }

        for future in concurrent.futures.as_completed(future_map):
            url = future_map[future]
            refs = grouped[url]
            result = future.result()
            record = {
                "url": url,
                "status": result.code,
                "note": result.note,
                "sources": [f"{r.source.name}:{r.line}" for r in refs],
                "source_details": [
                    {
                        "source": f"{r.source.name}:{r.line}",
                        "title": r.title or "",
                    }
                    for r in refs
                ],
                "titles": sorted({r.title for r in refs if r.title}),
            }
            if result.ok:
                passed.append(record)
            else:
                failures.append(record)

    return failures, passed, len(grouped)


def resolve_mode(args: argparse.Namespace) -> tuple[bool, bool, bool]:
    if args.internal and args.external:
        return True, True, False
    if args.internal:
        return True, False, False
    if args.external:
        return False, True, False

    if args.no_prompt or not sys.stdin.isatty():
        return True, True, False

    print("Select check mode:")
    print("1) Internal links only")
    print("2) External links only")
    print("3) Both")
    while True:
        choice = input("Enter 1/2/3 [default 3]: ").strip() or "3"
        if choice == "1":
            return True, False, True
        if choice == "2":
            return False, True, True
        if choice == "3":
            return True, True, True
        print("Invalid choice, please enter 1, 2, or 3.")


def write_human_report(
    output_path: Path,
    *,
    run_internal: bool,
    run_external: bool,
    internal_checked: int,
    internal_failures: list[dict],
    external_total: int,
    external_passed: list[dict],
    external_failures: list[dict],
) -> None:
    ts = dt.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    mode = "both"
    if run_internal and not run_external:
        mode = "internal"
    elif run_external and not run_internal:
        mode = "external"

    lines: list[str] = []
    lines.append("# Link Check Report")
    lines.append("")
    lines.append(f"- Generated at: {ts}")
    lines.append(f"- Mode: {mode}")
    lines.append("")

    if run_internal:
        lines.append("## Internal Links")
        lines.append("")
        lines.append(f"- Checked: {internal_checked}")
        lines.append(f"- Failed: {len(internal_failures)}")
        lines.append("")
        if internal_failures:
            lines.append("| Source | Href | Error |")
            lines.append("|---|---|---|")
            for item in internal_failures:
                src = f"{item['source']}:{item['line']}"
                href = item["href"].replace("|", "\\|")
                msg = item["message"].replace("|", "\\|")
                lines.append(f"| {src} | {href} | {msg} |")
        else:
            lines.append("No internal link failures.")
        lines.append("")

    if run_external:
        lines.append("## External Links")
        lines.append("")
        lines.append(f"- Unique URLs checked: {external_total}")
        lines.append(f"- Passed: {len(external_passed)}")
        lines.append(f"- Failed: {len(external_failures)}")
        if HAS_CURL:
            lines.append("- cURL fallback: enabled")
        else:
            lines.append("- cURL fallback: unavailable")
        lines.append("")
        if external_failures:
            page_fail_counter = Counter()
            note_fail_counter = Counter()
            page_fail_details: dict[str, list[dict[str, str | int]]] = {}
            for item in external_failures:
                note_fail_counter[classify_error(item["note"])] += 1
                details = item.get("source_details") or [{"source": s, "title": ""} for s in item["sources"]]
                for detail in details:
                    source = str(detail["source"])
                    title = str(detail.get("title", "") or "")
                    page = source.split(":", 1)[0]
                    page_fail_counter[page] += 1
                    line = 0
                    if ":" in source:
                        _, line_text = source.split(":", 1)
                        if line_text.isdigit():
                            line = int(line_text)
                    page_fail_details.setdefault(page, []).append(
                        {
                            "line": line,
                            "title": title,
                            "url": item["url"],
                            "note": str(item["note"]),
                        }
                    )

            lines.append("### Failed Links by Page")
            lines.append("")
            lines.append("| Page | Failed Links |")
            lines.append("|---|---|")
            for page, count in page_fail_counter.most_common():
                lines.append(f"| {page} | {count} |")
            lines.append("")

            lines.append("### Failed Link Details by Page")
            lines.append("")
            for page, _ in page_fail_counter.most_common():
                rows = page_fail_details.get(page, [])
                rows.sort(key=lambda item: (int(item["line"]), str(item["url"])))
                lines.append(f"#### {page} ({len(rows)})")
                lines.append("")
                lines.append("| Line | 站点：链接 | Error | 中文提示 |")
                lines.append("|---|---|---|---|")
                for row in rows:
                    line_text = str(row["line"]) if int(row["line"]) > 0 else "-"
                    title = str(row.get("title") or "").strip()
                    url_raw = str(row["url"])
                    title_and_url = f"{title}：{url_raw}" if title else url_raw
                    url = title_and_url.replace("|", "\\|")
                    note = compact_note(str(row["note"]), max_len=120).replace("|", "\\|")
                    cn_tip = explain_error_cn(str(row["note"])).replace("|", "\\|")
                    lines.append(f"| {line_text} | {url} | {note} | {cn_tip} |")
                lines.append("")

            lines.append("### Failure Types")
            lines.append("")
            lines.append("| Error | Count |")
            lines.append("|---|---|")
            for note, count in note_fail_counter.most_common():
                lines.append(f"| {str(note).replace('|', '\\|')} | {count} |")
            lines.append("")

        if external_failures:
            lines.append("| URL | 站点标题 | Error | 中文提示 | Sources |")
            lines.append("|---|---|---|---|---|")
            for item in sorted(external_failures, key=lambda x: x["url"]):
                url = item["url"].replace("|", "\\|")
                titles = ", ".join(item.get("titles") or []).replace("|", "\\|")
                note = str(item["note"]).replace("|", "\\|")
                cn_tip = explain_error_cn(str(item["note"])).replace("|", "\\|")
                sources = ", ".join(item["sources"]).replace("|", "\\|")
                lines.append(f"| {url} | {titles or '-'} | {note} | {cn_tip} | {sources} |")
        else:
            lines.append("No external link failures.")
        lines.append("")

    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text("\n".join(lines).rstrip() + "\n", encoding="utf-8")


def health_status_from_result(ok: bool, note: str) -> str:
    if ok:
        return "ok"
    normalized = note.lower()
    if "timed out" in normalized or "timeout" in normalized:
        return "timeout"
    return "down"


def write_health_json(
    output_path: Path,
    *,
    external_total: int,
    external_passed: list[dict],
    external_failures: list[dict],
) -> None:
    checked_at = dt.datetime.now(dt.timezone.utc).isoformat().replace("+00:00", "Z")
    links: dict[str, dict] = {}

    for ok, records in ((True, external_passed), (False, external_failures)):
        for item in records:
            url = str(item["url"])
            note = str(item.get("note") or "")
            links[url] = {
                "status": health_status_from_result(ok, note),
                "ok": ok,
                "code": item.get("status"),
                "note": compact_note(note),
                "checked_at": checked_at,
                "sources": item.get("sources") or [],
                "titles": item.get("titles") or [],
            }

    payload = {
        "generated_at": checked_at,
        "summary": {
            "external_total": external_total,
            "ok": len(external_passed),
            "failed": len(external_failures),
        },
        "links": links,
    }
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description="Check internal and external links in HTML pages")
    parser.add_argument("--internal", action="store_true", help="Only check internal links")
    parser.add_argument("--external", action="store_true", help="Only check external links")
    parser.add_argument("--workers", type=int, default=16, help="Worker count for external checks")
    parser.add_argument("--timeout", type=float, default=10.0, help="Per-request timeout in seconds")
    parser.add_argument("--retries", type=int, default=2, help="Retries for external checks")
    parser.add_argument("--retry-pause", type=float, default=0.6, help="Pause between retries")
    parser.add_argument("--report", type=Path, help="Optional JSON report path")
    parser.add_argument("--human-report", type=Path, help="Optional markdown report path")
    parser.add_argument("--health-json", type=Path, help="Optional frontend link-health JSON output path")
    parser.add_argument("--allow-fail", action="store_true", help="Exit 0 even when link failures are found")
    parser.add_argument("--no-prompt", action="store_true", help="Disable interactive mode selection when no flags are provided")
    args = parser.parse_args()

    run_internal, run_external, interactive_selected = resolve_mode(args)
    refs = collect_links()

    internal_failures: list[dict] = []
    external_failures: list[dict] = []
    external_passed: list[dict] = []
    internal_checked = 0
    external_total = 0

    if run_internal:
        internal_failures, internal_checked = check_internal(refs)
        if internal_failures:
            for item in internal_failures:
                print(
                    f"INTERNAL_FAIL {item['source']}:{item['line']} {item['href']} -> {item['message']}",
                    file=sys.stderr,
                )
        else:
            print("INTERNAL_OK")

    if run_external:
        external_failures, external_passed, external_total = check_external(
            refs,
            workers=args.workers,
            timeout=args.timeout,
            retries=args.retries,
            pause=args.retry_pause,
        )
        for item in external_failures:
            src = ", ".join(item["sources"])
            print(f"EXTERNAL_FAIL {item['url']} ({item['note']}) [{src}]", file=sys.stderr)
        print(f"EXTERNAL_OK {len(external_passed)} / EXTERNAL_FAIL {len(external_failures)}")

    if args.report:
        payload = {
            "internal_checked": internal_checked,
            "internal_failures": internal_failures,
            "external_total": external_total,
            "external_failures": external_failures,
            "external_passed": external_passed,
        }
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"WROTE_JSON_REPORT {args.report}")

    if args.health_json:
        write_health_json(
            args.health_json,
            external_total=external_total,
            external_passed=external_passed,
            external_failures=external_failures,
        )
        print(f"WROTE_HEALTH_JSON {args.health_json}")

    human_report = args.human_report
    if human_report is None and interactive_selected:
        human_report = DEFAULT_HUMAN_REPORT

    if human_report is not None:
        write_human_report(
            human_report,
            run_internal=run_internal,
            run_external=run_external,
            internal_checked=internal_checked,
            internal_failures=internal_failures,
            external_total=external_total,
            external_passed=external_passed,
            external_failures=external_failures,
        )
        print(f"WROTE_HUMAN_REPORT {human_report}")

    failed = bool(internal_failures or external_failures)
    if args.allow_fail:
        return 0
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
