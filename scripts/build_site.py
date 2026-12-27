#!/usr/bin/env python3
"""Bundle data/*.json + study-hub/template.html into standalone index.html.

Usage:
    python3 scripts/build_site.py
    python3 scripts/build_site.py --out-dir _site
    python3 scripts/build_site.py --use-local-progress
"""
from __future__ import annotations

import argparse
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
HUB = ROOT / "study-hub"
TEMPLATE = HUB / "template.html"


def read_json(path: pathlib.Path):
    return json.loads(path.read_text(encoding="utf-8"))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--out-dir",
        type=pathlib.Path,
        default=HUB,
        help="Directory where index.html will be written (default: study-hub/).",
    )
    parser.add_argument(
        "--use-local-progress",
        action="store_true",
        help="Embed local progress.json instead of neutral data/topics.json.",
    )
    args = parser.parse_args()

    progress_path = (
        ROOT / "progress.json"
        if args.use_local_progress and (ROOT / "progress.json").exists()
        else DATA / "topics.json"
    )
    progress = read_json(progress_path)
    progress.pop("aldineProject", None)

    payload = {
        "progress": progress,
        "cards": read_json(DATA / "cards.json"),
        "matrices": read_json(DATA / "matrices.json"),
        "feynman": read_json(DATA / "feynman.json"),
        "plan": read_json(DATA / "plan.json"),
    }
    blob = json.dumps(payload, ensure_ascii=False).replace("</", "<\\/")
    tpl = TEMPLATE.read_text(encoding="utf-8")
    marker = "/*__EMBEDDED_DATA__*/null"
    if marker not in tpl:
        raise RuntimeError(f"Marker not found in {TEMPLATE}: {marker}")
    rendered = tpl.replace(marker, blob, 1)

    args.out_dir.mkdir(parents=True, exist_ok=True)
    output = args.out_dir / "index.html"
    output.write_text(rendered, encoding="utf-8")
    (args.out_dir / ".nojekyll").write_text("", encoding="utf-8")
    print(f"Built {output} ({output.stat().st_size:,} bytes, {len(payload['cards']['cards'])} cards, source={progress_path.name})")


if __name__ == "__main__":
    main()
