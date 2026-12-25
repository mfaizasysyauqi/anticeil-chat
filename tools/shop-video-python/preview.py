#!/usr/bin/env python3
from __future__ import annotations

import json
from pathlib import Path

TEMPLATE = Path(__file__).resolve().parent / "preview_template.html"
SPEC_PLACEHOLDER = "__SPEC_JSON__"
BASE_PLACEHOLDER = "__BASE_URL__"


def build_preview_html(spec: dict, root: Path) -> str:
    payload = json.dumps(spec, ensure_ascii=False).replace("</", "<\\/")
    base = root.resolve().as_uri() + "/"
    template = TEMPLATE.read_text(encoding="utf-8")
    return template.replace(SPEC_PLACEHOLDER, payload).replace(BASE_PLACEHOLDER, base)
