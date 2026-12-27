#!/usr/bin/env python3
"""Build deterministic Anki .apkg deck from data/cards.json using genanki.

Usage:
    uv run --with genanki python3 scripts/build_anki.py
    python3 scripts/build_anki.py --out-dir _site
"""
from __future__ import annotations

import argparse
import hashlib
import html
import json
import pathlib
import re
import sys

try:
    import genanki
except ImportError:
    print(
        "Missing genanki. Run with:\n"
        "  uv run --with genanki python3 scripts/build_anki.py",
        file=sys.stderr,
    )
    raise SystemExit(1)

ROOT = pathlib.Path(__file__).resolve().parent.parent
CARDS_PATH = ROOT / "data" / "cards.json"
ALLOWED_TAG_RE = re.compile(r"</?(?:b|i|br|code|strong|em|ul|li|p)\s*/?>", re.I)

MODEL_ID = 1849203741
BASE_DECK_ID = 1849204000

TYPE_LABELS = {
    "def": "Definíció",
    "formula": "Képlet",
    "compare": "Összehasonlítás",
    "law": "Jog / Szabvány",
    "trap": "Szóbeli csapda",
    "update": "2025–2026 frissítés",
}

CSS = """
.card {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans", sans-serif;
  font-size: 16px;
  line-height: 1.5;
  color: #1f2937;
  background-color: #ffffff;
  text-align: left;
  padding: 16px;
  max-width: 720px;
  margin: 0 auto;
}
.nightMode .card {
  color: #e5e7eb;
  background-color: #111827;
}
.meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 14px;
  font-size: 12px;
}
.badge {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  font-weight: 600;
  background: #e0e7ff;
  color: #1e3a8a;
}
.badge-type { background: #fef3c7; color: #92400e; }
.badge-diff { background: #f3f4f6; color: #374151; }
.nightMode .badge { background: #312e81; color: #e0e7ff; }
.nightMode .badge-type { background: #78350f; color: #fef3c7; }
.nightMode .badge-diff { background: #374151; color: #e5e7eb; }
.front {
  font-size: 18px;
  font-weight: 600;
  margin: 8px 0 12px 0;
}
.sub {
  font-size: 13px;
  color: #6b7280;
  margin-top: 8px;
}
.nightMode .sub { color: #9ca3af; }
hr#answer {
  border: none;
  border-top: 1px solid #d1d5db;
  margin: 14px 0;
}
.nightMode hr#answer { border-top-color: #374151; }
.back { font-size: 16px; }
.note-box {
  margin-top: 12px;
  padding: 10px 12px;
  border-left: 3px solid #6366f1;
  background: #eef2ff;
  border-radius: 4px;
  font-size: 14px;
}
.nightMode .note-box {
  background: #1e1b4b;
  color: #e0e7ff;
  border-left-color: #818cf8;
}
"""

MODEL = genanki.Model(
    MODEL_ID,
    "AT MSc ZV 2026 Kártya",
    fields=[
        {"name": "CardID"},
        {"name": "Topic"},
        {"name": "Subtopic"},
        {"name": "TypeLabel"},
        {"name": "Difficulty"},
        {"name": "Front"},
        {"name": "Back"},
        {"name": "Note"},
    ],
    templates=[
        {
            "name": "Kérdés → Válasz",
            "qfmt": """
<div class="meta">
  <span class="badge">{{Topic}}</span>
  <span class="badge badge-type">{{TypeLabel}}</span>
  <span class="badge badge-diff">{{Difficulty}}</span>
</div>
<div class="front">{{Front}}</div>
<div class="sub">{{Subtopic}}</div>
""",
            "afmt": """
{{FrontSide}}
<hr id="answer">
<div class="back">{{Back}}</div>
{{#Note}}
<div class="note-box"><strong>Megjegyzés / vizsgatipp:</strong> {{Note}}</div>
{{/Note}}
""",
        }
    ],
    css=CSS,
)


def stable_guid(card_id: str) -> str:
    return hashlib.sha1(f"at-msc-zv-2026:{card_id}".encode("utf-8")).hexdigest()[:16]


def deck_id_for(topic: str) -> int:
    digest = hashlib.sha1(f"at-msc-zv-2026-deck:{topic}".encode("utf-8")).hexdigest()[:8]
    return BASE_DECK_ID + (int(digest, 16) % 1000000)


def validate_cards(data: dict) -> None:
    valid_topics = set(data.get("topicNames", {}).keys())
    seen_ids: set[str] = set()
    for c in data["cards"]:
        cid = c.get("id", "")
        if not cid or cid in seen_ids:
            raise ValueError(f"Missing or duplicate card id: {cid!r}")
        seen_ids.add(cid)
        if c.get("topic") not in valid_topics:
            raise ValueError(f"Unknown topic {c.get('topic')!r} on card {cid}")
        if c.get("type", "def") not in TYPE_LABELS:
            raise ValueError(f"Unknown type {c.get('type')!r} on card {cid}")
        for field in ("front", "back", "note"):
            raw = c.get(field, "")
            stripped = ALLOWED_TAG_RE.sub("", raw)
            if "<" in stripped or ">" in stripped:
                raise ValueError(
                    f"Unescaped '<' or '>' in {cid}.{field} — use &lt; / &gt;: {raw}"
                )


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--out-dir",
        type=pathlib.Path,
        default=None,
        help="Write AT_MSc_ZV_2026.apkg into this directory (default: dist/ and study-hub/).",
    )
    args = parser.parse_args()

    data = json.loads(CARDS_PATH.read_text(encoding="utf-8"))
    validate_cards(data)
    cards = data["cards"]

    decks: dict[str, genanki.Deck] = {}
    for c in cards:
        cid = c["id"]
        topic = c["topic"]
        part_name = "I. Elméleti" if topic.startswith("E") else "II. Gyakorlati"
        topic_short = data.get("topicNames", {}).get(topic, topic)
        deck_name = f"AT MSc ZV 2026::{part_name}::{topic} – {topic_short}"

        if deck_name not in decks:
            decks[deck_name] = genanki.Deck(deck_id_for(topic), deck_name)

        ctype = c.get("type", "def")
        diff = int(c.get("difficulty", 1))
        diff_stars = "★" * diff + "☆" * (3 - diff)
        tags = ["at_msc_zv_2026", topic.lower(), ctype]
        for t in c.get("tags", []):
            clean = str(t).strip().replace(" ", "_")
            if clean and clean not in tags:
                tags.append(clean)

        note = genanki.Note(
            model=MODEL,
            fields=[
                html.escape(cid),
                html.escape(topic),
                html.escape(c.get("subtopic", "")),
                html.escape(TYPE_LABELS.get(ctype, ctype)),
                diff_stars,
                c["front"],
                c["back"],
                c.get("note", ""),
            ],
            guid=stable_guid(cid),
            tags=tags,
        )
        decks[deck_name].add_note(note)

    package = genanki.Package(list(decks.values()))
    if args.out_dir is not None:
        args.out_dir.mkdir(parents=True, exist_ok=True)
        out_path = args.out_dir / "AT_MSc_ZV_2026.apkg"
        package.write_to_file(str(out_path))
        print(f"Built {out_path} ({len(cards)} cards across {len(decks)} decks)")
    else:
        out_dist = ROOT / "dist" / "AT_MSc_ZV_2026.apkg"
        out_hub = ROOT / "study-hub" / "AT_MSc_ZV_2026.apkg"
        out_dist.parent.mkdir(parents=True, exist_ok=True)
        package.write_to_file(str(out_dist))
        out_hub.parent.mkdir(parents=True, exist_ok=True)
        out_hub.write_bytes(out_dist.read_bytes())
        print(f"Built {out_dist} ({len(cards)} cards across {len(decks)} decks)")
        print(f"Copied to {out_hub}")


if __name__ == "__main__":
    main()
