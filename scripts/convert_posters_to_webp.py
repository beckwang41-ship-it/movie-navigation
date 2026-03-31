#!/usr/bin/env python3
"""
批量将海报转为 WebP，并可按最大宽度缩放以减小体积。

默认输入目录: posters
默认输出策略: 与原图同目录、同文件名、扩展名改为 .webp
"""

from __future__ import annotations

import argparse
from pathlib import Path
from typing import Iterable

from PIL import Image


SUPPORTED_EXT = {".jpg", ".jpeg", ".png"}


def iter_images(input_dir: Path, recursive: bool) -> Iterable[Path]:
    pattern = "**/*" if recursive else "*"
    for path in input_dir.glob(pattern):
        if not path.is_file():
            continue
        if path.suffix.lower() in SUPPORTED_EXT:
            yield path


def convert_one(src: Path, quality: int, method: int, max_width: int, force: bool) -> tuple[int, int, bool]:
    dst = src.with_suffix(".webp")
    if not force and dst.exists() and dst.stat().st_mtime >= src.stat().st_mtime:
        return src.stat().st_size, dst.stat().st_size, False

    with Image.open(src) as img:
        # WebP 对 RGB/RGBA 支持最好，避免调色板模式兼容问题
        if img.mode == "P" and "transparency" in img.info:
            img = img.convert("RGBA")
        elif img.mode not in ("RGB", "RGBA"):
            img = img.convert("RGB")

        if max_width > 0 and img.width > max_width:
            target_h = max(1, round(img.height * (max_width / img.width)))
            img = img.resize((max_width, target_h), Image.Resampling.LANCZOS)

        img.save(
            dst,
            format="WEBP",
            quality=quality,
            method=method,
            optimize=True,
        )

    return src.stat().st_size, dst.stat().st_size, True


def human_size(num: int) -> str:
    units = ["B", "KB", "MB", "GB"]
    size = float(num)
    unit = 0
    while size >= 1024 and unit < len(units) - 1:
        size /= 1024
        unit += 1
    return f"{size:.2f}{units[unit]}"


def main() -> int:
    parser = argparse.ArgumentParser(description="批量转海报为 WebP 并压缩")
    parser.add_argument("--input-dir", default="posters", help="输入目录（默认 posters）")
    parser.add_argument("--recursive", action="store_true", help="递归处理子目录")
    parser.add_argument("--quality", type=int, default=78, help="WebP 质量 1-100（默认 78）")
    parser.add_argument("--method", type=int, default=6, help="WebP 编码方法 0-6（默认 6）")
    parser.add_argument("--max-width", type=int, default=480, help="最大宽度，超过则等比缩放（默认 480）")
    parser.add_argument("--force", action="store_true", help="强制重建已有 webp 文件")
    args = parser.parse_args()

    quality = min(100, max(1, args.quality))
    method = min(6, max(0, args.method))
    max_width = max(0, args.max_width)

    input_dir = Path(args.input_dir).resolve()
    if not input_dir.exists() or not input_dir.is_dir():
        print(f"[ERROR] 输入目录不存在: {input_dir}")
        return 1

    files = list(iter_images(input_dir, args.recursive))
    if not files:
        print(f"[WARN] 未找到可转换图片: {input_dir}")
        return 0

    total_src = 0
    total_dst = 0
    converted = 0
    skipped = 0

    for src in files:
        try:
            src_size, dst_size, changed = convert_one(
                src=src,
                quality=quality,
                method=method,
                max_width=max_width,
                force=args.force,
            )
            total_src += src_size
            total_dst += dst_size
            if changed:
                converted += 1
            else:
                skipped += 1
        except Exception as err:  # noqa: BLE001
            print(f"[FAIL] {src}: {err}")

    saved = total_src - total_dst
    ratio = (saved / total_src * 100) if total_src else 0.0
    print("=== WebP 转换完成 ===")
    print(f"目录: {input_dir}")
    print(f"扫描文件: {len(files)}")
    print(f"新转换: {converted}")
    print(f"跳过(已最新): {skipped}")
    print(f"原图总量: {human_size(total_src)}")
    print(f"WebP总量: {human_size(total_dst)}")
    print(f"节省体积: {human_size(saved)} ({ratio:.1f}%)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
