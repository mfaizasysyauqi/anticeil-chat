#!/usr/bin/env python3
"""Audit hard limit < 500 baris untuk seluruh runtime Anticeil.

Mencakup: server_elixir (.ex/.exs), server_rust (.rs), src (.ts/.tsx/.css/.json).

    python scripts/check_line_limit.py            # laporan
    python scripts/check_line_limit.py --strict   # gagal jika ada pelanggaran
"""

from __future__ import annotations

import sys
from pathlib import Path

LIMIT = 500
ROOT = Path(__file__).resolve().parent.parent

TARGETS = [
    (Path("server_elixir/lib"), {".ex", ".exs"}),
    (Path("server_elixir/test"), {".ex", ".exs"}),
    (Path("server_elixir/config"), {".exs"}),
    (Path("server_rust/src"), {".rs"}),
    (Path("src"), {".ts", ".tsx", ".css", ".json"}),
]

IGNORED_DIRS = {"node_modules", "dist", "_build", "deps", "target", ".git", ".tmp", "coverage"}


def iter_files(base: Path, suffixes: set[str]):
    for path in base.rglob("*"):
        if not path.is_file() or path.suffix not in suffixes:
            continue
        if any(part in IGNORED_DIRS for part in path.parts):
            continue
        yield path


def line_count(path: Path) -> int:
    return len(path.read_text(encoding="utf-8", errors="ignore").splitlines())


def main() -> int:
    strict = "--strict" in sys.argv
    checked = 0
    offenders: list[tuple[int, str]] = []

    for relative, suffixes in TARGETS:
        base = ROOT / relative
        if not base.exists():
            continue
        for path in iter_files(base, suffixes):
            checked += 1
            lines = line_count(path)
            if lines > LIMIT:
                offenders.append((lines, str(path.relative_to(ROOT))))

    offenders.sort(reverse=True)

    for lines, name in offenders:
        print(f"{lines} baris: {name}")

    print(f"TOTAL file diperiksa: {checked}; melebihi {LIMIT} baris: {len(offenders)}")

    if offenders and strict:
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
