#!/usr/bin/env python3
"""Leckék és kártyák ellenőrzése (séma, azonosítók, terjedelem, képletek).

Használat:
    python3 scripts/validate_content.py          # minden tétel
    python3 scripts/validate_content.py E4 G1    # csak ezek
    python3 scripts/validate_content.py --games  # csak a játékok
    python3 scripts/validate_content.py --abbr [fájl]  # csak a rövidítések (alapból data/abbreviations.yaml)
Kilépési kód: 1, ha van ERROR. A képletellenőrzéshez kell: (cd web && npm ci)
"""
from __future__ import annotations

import json
import pathlib
import re
import subprocess
import sys

import yaml

ROOT = pathlib.Path(__file__).resolve().parent.parent
TOPICS = {t["id"]: t for t in json.loads((ROOT / "data/topics.json").read_text("utf-8"))["topics"]}
ALL_SUBS = {s["id"] for t in TOPICS.values() for s in t["subtopics"]}
KEPT = set((ROOT / "data/cards/_kept_ids.txt").read_text().split())
TYPES = {"def", "formula", "compare", "law", "trap", "update", "why", "apply"}
MATH = re.compile(r"\\\[(.+?)\\\]|\\\((.+?)\\\)", re.S)
CODE = re.compile(r"```.*?```|`[^`]*`", re.S)
LATEX = re.compile(r"\\[a-zA-Z]{2,}")
EMOJI = re.compile("[\U0001F300-\U0001FAFF\u2600-\u27BF\u2B00-\u2BFF]")
HTML = re.compile(r"</?(b|i|br|p|ul|li|div|span|strong|em|sub|sup)\b[^>]*>")
FILLER = re.compile(
    r"fontos megjegyezni|összességében elmondható|mai digitális világ|kulcsfontosságú szerepet|elengedhetetlen", re.I
)
errors: list[str] = []
warns: list[str] = []
formulas: list[dict] = []


def err(where, msg):
    errors.append(f"ERROR {where}: {msg}")


def warn(where, msg):
    warns.append(f"warn  {where}: {msg}")


def words(s):
    return len(re.findall(r"\w+", MATH.sub(" x ", s or "")))


def text(where, s, card=False, optional=False, lo=0, hi=None):
    if not isinstance(s, str) or not s.strip():
        if not optional:
            err(where, "hiányzó vagy nem szöveges mező")
        return
    for m in MATH.finditer(s):
        formulas.append({"where": where, "tex": m[1] or m[2], "display": bool(m[1])})
    plain = CODE.sub(" ", MATH.sub(" ", s))
    if any(d in plain for d in ("\\(", "\\)", "\\[", "\\]")):
        err(where, "páratlan képlethatároló")
    if m := LATEX.search(plain):
        err(where, f"LaTeX-parancs képleten kívül: {m[0]!r}")
    if re.search(r"\$[^$\n]+\$", plain):
        err(where, "$...$ képlet; \\( \\) kell")
    if HTML.search(plain):
        err(where, "nyers HTML")
    if EMOJI.search(plain):
        err(where, "emoji vagy piktogram")
    if m := FILLER.search(plain):
        warn(where, f"töltelékszöveg: {m[0]!r}")
    if re.search(r"^#{1,6} ", plain, re.M):
        err(where, "címsor a szövegben")
    if card and ("```" in s or re.search(r"^\|", s, re.M)):
        err(where, "kártyán nem lehet táblázat vagy kódblokk")
    n = words(s)
    if n < lo:
        warn(where, f"rövid ({n} szó, min. {lo})")
    if hi and n > hi:
        warn(where, f"hosszú ({n} szó, max. {hi})")


def load(path):
    if not path.exists():
        err(path.name, "nincs ilyen fájl")
        return None
    try:
        return yaml.safe_load(path.read_text("utf-8"))
    except yaml.YAMLError as e:
        err(f"{path.parent.name}/{path.name}", f"YAML: {e}")
        return None


def lesson(tid):
    d = load(ROOT / f"data/lessons/{tid}.yaml")
    if not d:
        return
    if d.get("topic") != tid:
        err(tid, "topic mező eltér")
    text(f"{tid}.big_picture", d.get("big_picture"), lo=60, hi=190)
    outline = d.get("oral_outline") or []
    if not 5 <= len(outline) <= 8:
        err(tid, f"oral_outline {len(outline)} lépés (5-8)")
    if abs(sum(float(x.get("min", 0)) for x in outline) - 10) > 0.01:
        err(tid, "oral_outline percei nem 10-re jönnek ki")
    for i, x in enumerate(outline):
        text(f"{tid}.outline[{i}]", x.get("say"))
    want = [s["id"] for s in TOPICS[tid]["subtopics"]]
    got = [s.get("id") for s in d.get("subtopics") or []]
    if want != got:
        err(tid, f"altételek: várt {want}, van {got}")
    pos = []
    for s in d.get("subtopics") or []:
        w = s.get("id", "?")
        text(f"{w}.question", s.get("question"), hi=35)
        if not isinstance(s.get("minutes"), (int, float)) or not 3 <= s["minutes"] <= 20:
            err(w, "minutes 3-20")
        for k in ("q", "a"):
            text(f"{w}.pretest.{k}", (s.get("pretest") or {}).get(k))
        text(f"{w}.plain", s.get("plain"), lo=150, hi=720)
        text(f"{w}.example.title", (s.get("example") or {}).get("title"))
        text(f"{w}.example.body", (s.get("example") or {}).get("body"), lo=50, hi=330)
        limits = (("terms", 3, 8), ("say_it", 3, 6), ("pitfalls", 1, 3), ("questions", 3, 5), ("quiz", 2, 2))
        for k, lo, hi in limits:
            n = len(s.get(k) or [])
            if not lo <= n <= hi:
                err(w, f"{k}: {n} elem ({lo}-{hi})")
        for i, t in enumerate(s.get("terms") or []):
            text(f"{w}.terms[{i}].term", t.get("term"))
            text(f"{w}.terms[{i}].meaning", t.get("meaning"), hi=32)
        for i, t in enumerate(s.get("say_it") or []):
            text(f"{w}.say_it[{i}]", t)
        for i, t in enumerate(s.get("pitfalls") or []):
            text(f"{w}.pitfalls[{i}].wrong", t.get("wrong"))
            text(f"{w}.pitfalls[{i}].right", t.get("right"))
        questions = s.get("questions") or []
        for i, q in enumerate(questions):
            if q.get("level") not in (1, 2, 3):
                err(w, f"questions[{i}].level")
            text(f"{w}.questions[{i}].q", q.get("q"))
            text(f"{w}.questions[{i}].a", q.get("a"), lo=12, hi=150)
        if questions and not any(q.get("level") == 3 for q in questions):
            err(w, "nincs 3-as szintű kérdés")
        for i, q in enumerate(s.get("quiz") or []):
            opts = q.get("options") or []
            c = q.get("correct")
            if not 3 <= len(opts) <= 4:
                err(w, f"quiz[{i}] opciók száma")
            if not isinstance(c, int) or not 0 <= c < len(opts):
                err(w, f"quiz[{i}].correct")
            else:
                pos.append(c)
                sizes = [words(str(x)) for x in opts]
                if len({str(x) for x in opts}) != len(opts):
                    err(w, f"quiz[{i}] ismétlődő opció")
                if sizes[c] > 1.8 * max([n for j, n in enumerate(sizes) if j != c] + [3]):
                    warn(w, f"quiz[{i}] a helyes válasz feltűnően hosszú")
            text(f"{w}.quiz[{i}].q", q.get("q"))
            text(f"{w}.quiz[{i}].why", q.get("why"))
            for j, x in enumerate(opts):
                text(f"{w}.quiz[{i}].options[{j}]", x)
        for r in s.get("related") or []:
            if r not in ALL_SUBS or r == w:
                err(w, f"related: {r}")
    if pos and max(pos.count(i) for i in set(pos)) > 0.6 * len(pos):
        warn(tid, f"a helyes kvízválasz túl gyakran ugyanott: {pos}")


def cards(tid, seen):
    d = load(ROOT / f"data/cards/{tid}.yaml")
    if not d:
        return 0
    cs = d.get("cards") or []
    subs = {s["id"]: 0 for s in TOPICS[tid]["subtopics"]}
    for c in cs:
        cid = str(c.get("id", "?"))
        w = f"card {cid}"
        if not re.fullmatch(tid.lower() + r"-\d{3}", cid):
            err(w, "id formátum")
        if cid in seen:
            err(w, "ismétlődő id")
        seen.add(cid)
        if c.get("sub") not in subs:
            err(w, f"sub: {c.get('sub')}")
        else:
            subs[c["sub"]] += 1
        if c.get("type") not in TYPES:
            err(w, f"type: {c.get('type')}")
        if c.get("tier") not in (1, 2):
            err(w, "tier 1|2")
        if c.get("difficulty") not in (1, 2, 3):
            err(w, "difficulty 1-3")
        text(f"{w}.front", c.get("front"), card=True, hi=45)
        text(f"{w}.back", c.get("back"), card=True, hi=75)
        text(f"{w}.explain", c.get("explain"), card=True, hi=110)
        text(f"{w}.example", c.get("example"), card=True, optional=True, hi=110)
    missing = {k for k in KEPT if k.startswith(tid.lower() + "-")} - {c.get("id") for c in cs}
    if missing:
        err(tid, f"eltűnt meglévő kártya-id: {sorted(missing)}")
    for k, n in subs.items():
        if n < 2:
            err(k, f"csak {n} kártya (min. 2)")
        if n > 7:
            warn(k, f"{n} kártya, sok")
    if cs:
        base = sum(c.get("tier") == 1 for c in cs) / len(cs)
        if base > 0.62:
            warn(tid, f"alapkártyák aránya {base:.0%}")
        deep = sum(c.get("type") in {"why", "apply", "compare", "trap"} for c in cs) / len(cs)
        if deep < 0.25:
            err(tid, f"megértést kérő kártya csak {deep:.0%}")
    return len(cs)


def games():
    seen: set[str] = set()
    count = {"sort": 0, "items": 0, "order": 0}
    for p in sorted((ROOT / "data/games").glob("*.yaml")):
        d = load(p) or {}
        for g in (d.get("sort") or []) + (d.get("order") or []):
            w = f"játék {g.get('id')}"
            if not re.fullmatch(r"[a-z0-9-]+", str(g.get("id"))) or g["id"] in seen:
                err(w, "hibás vagy ismétlődő id")
            seen.add(g.get("id"))
            text(f"{w}.title", g.get("title"))
            text(f"{w}.question", g.get("question"))
            if not g.get("subs") or any(x not in ALL_SUBS for x in g["subs"]):
                err(w, f"subs: {g.get('subs')}")
        for g in d.get("sort") or []:
            w, opts, items = f"játék {g.get('id')}", g.get("options") or [], g.get("items") or []
            count["sort"] += 1
            count["items"] += len(items)
            if not 3 <= len(opts) <= 6 or len(set(opts)) != len(opts):
                err(w, "3-6 különböző opció kell")
            if not 9 <= len(items) <= 14:
                err(w, f"{len(items)} elem (9-14)")
            for i, x in enumerate(items):
                text(f"{w}[{i}].text", x.get("text"), lo=6, hi=45)
                text(f"{w}[{i}].why", x.get("why"), hi=60)
                if x.get("answer") not in opts:
                    err(f"{w}[{i}]", f"answer nincs az opciók között: {x.get('answer')}")
                elif re.search(rf"\b{re.escape(str(x['answer']))}\b", str(x.get("text")), re.I):
                    err(f"{w}[{i}]", "a szövegben benne van a megoldás")
            for o in opts:
                if sum(x.get("answer") == o for x in items) < 2:
                    err(w, f"{o}: kevesebb mint két elem")
        for g in d.get("order") or []:
            w, steps = f"játék {g.get('id')}", g.get("steps") or []
            count["order"] += 1
            if not 4 <= len(steps) <= 7 or len(set(steps)) != len(steps):
                err(w, "4-7 különböző lépés kell")
            for i, x in enumerate(steps):
                text(f"{w}.steps[{i}]", x, hi=20)
                if re.search(r"\b(először|ezután|azután|végül|elsőként|utolsóként|majd)\b", str(x), re.I):
                    err(f"{w}.steps[{i}]", "sorrendet eláruló szó")
            text(f"{w}.why", g.get("why"), hi=80)
    return count


def check_math():
    if not formulas:
        return
    if not (ROOT / "web/node_modules/katex").exists():
        warn("katex", "nincs telepítve (cd web && npm ci), a képletek ellenőrizetlenek")
        return
    js = """
const k = require('katex'); let s = '';
process.stdin.on('data', d => s += d).on('end', () => {
  const bad = [];
  for (const f of JSON.parse(s)) {
    try { k.renderToString(f.tex, { throwOnError: true, displayMode: f.display, strict: 'ignore' }); }
    catch (e) { bad.push([f.where, e.message]); }
  }
  console.log(JSON.stringify(bad));
});"""
    r = subprocess.run(
        ["node", "-e", js], input=json.dumps(formulas), text=True, capture_output=True, cwd=ROOT / "web"
    )
    if r.returncode:
        err("katex", r.stderr[-400:])
        return
    for where, msg in json.loads(r.stdout):
        err(where, f"KaTeX: {msg[:160]}")


def abbreviations(path=ROOT / "data/abbreviations.yaml"):
    """Rövidítések: kötelező mezők, hossz, és hogy egy alak egy helyen csak egyet jelentsen."""
    items = load(path) or []
    cards = {c["id"] for t in TOPICS for c in (load(ROOT / f"data/cards/{t}.yaml") or {}).get("cards", [])}
    places = set(TOPICS) | ALL_SUBS | cards
    used: dict[str, list] = {}
    for x in items:
        w = f"abbr {x.get('term')!r}"
        if extra := set(x) - {"term", "forms", "full", "hu", "note", "in"}:
            err(w, f"ismeretlen mező: {sorted(extra)}")
        for k in ("term", "full", "note"):
            text(w + "." + k, x.get(k))
        text(w + ".hu", x.get("hu"), optional=True)
        for k in ("term", "full", "hu", "note"):
            if re.search(r"\\\(|\*\*|`|\s$", str(x.get(k) or "")):
                err(w, f"{k}: csak sima szöveg lehet (képlet, félkövér, kód nélkül)")
        note = str(x.get("note") or "")
        if not 6 <= words(note) <= 45:
            err(w, f"note {words(note)} szó (6-45)")
        if not note.endswith((".", "?", ")", "”")):
            err(w, "note nem mondattal végződik")
        for i in x.get("in") or []:
            if i not in places:
                err(w, f"in: nincs ilyen hely: {i}")
        for f in x.get("forms") or [x.get("term")]:
            used.setdefault(str(f), []).append(x)
    for f, xs in used.items():
        if len(xs) > 1:
            if sum(not x.get("in") for x in xs) > 1:
                err(f"abbr {f!r}", "több jelentés, de egynél többnél hiányzik az in")
            where = [i for x in xs for i in x.get("in") or []]
            if len(where) != len(set(where)):
                err(f"abbr {f!r}", "két jelentés ugyanarra a helyre mutat")
    return len(items)


def main():
    if "--abbr" in sys.argv:
        paths = [pathlib.Path(a) for a in sys.argv[2:]] or [ROOT / "data/abbreviations.yaml"]
        n = sum(abbreviations(p.resolve()) for p in paths)
        print("\n".join(warns + errors))
        print(f"{n} rövidítés: {len(errors)} hiba, {len(warns)} figyelmeztetés")
        sys.exit(bool(errors))
    only_games = "--games" in sys.argv
    ids = [] if only_games else sys.argv[1:] or list(TOPICS)
    seen: set[str] = set()
    total = 0
    for t in ids:
        lesson(t)
        total += cards(t, seen)
    g = games() if only_games or len(ids) == len(TOPICS) else None
    n_abbr = abbreviations() if not only_games and len(ids) == len(TOPICS) else 0
    check_math()
    print("\n".join(warns + errors))
    if g:
        print(f"\nJátékok: {g['sort']} válogató ({g['items']} elem), {g['order']} sorrend")
    if n_abbr:
        print(f"\nRövidítések: {n_abbr}")
    print(
        f"\n{len(ids)} tétel, {total} kártya, {len(formulas)} képlet: "
        f"{len(errors)} hiba, {len(warns)} figyelmeztetés"
    )
    sys.exit(bool(errors))


if __name__ == "__main__":
    main()
