---
name: flashcard-builder
description: >-
  Leckék és tanulókártyák írása vagy javítása a data/lessons/*.yaml és
  data/cards/*.yaml forrásban, majd az Anki-pakli (.apkg) és a tanulóoldal
  újraépítése. Használd új kártyák, leckemagyarázatok készítésekor vagy
  frissítésekor, és ha megváltozott az Aldine-szöveg.
---

# Lecke- és kártyakészítő

## Források
- Leckék: `data/lessons/<ID>.yaml`, kártyák: `data/cards/<ID>.yaml` (ID: E1–E6, G1–G7)
- **Írás előtt olvasd el:** `data/lessons/AUTHORING.md` (séma, stílus) és `data/lessons/_minta.yaml` (minta)
- Szakmai alap: `sources/aldine_main.tex` (helyi). Frissítés: `python3 scripts/sync_aldine.py`, amely kiírja a változott altételeket.

## Szabályok
1. A kártya `id` mezője állandó: ebből képződik az Anki-GUID. Meglévőt ne nevezz át, ne használj újra.
2. Egy kártya egy dolgot kérdez. `back`: rövid válasz, `explain`: miért van így, `example`: konkrét eset.
3. Képlet: `\( ... \)` és `\[ ... \]`. Nyers HTML és emoji nem kell.
4. A példák számait mindig számold újra pythonnal.
5. Jogszabály, határidő, verziószám csak ellenőrzött forrásból. Ha a main.tex hibás, a helyeset írd, és jelezd a felhasználónak.

## Kész, ha
```bash
python3 scripts/validate_content.py <ID>                    # 0 hiba
npm run build --prefix web
uv run --with genanki python3 scripts/build_anki.py
(cd web && node smoke.mjs ../study-hub/index.html)
```

A `study-hub/index.html` az Aldine-szöveget is tartalmazza, ezért nem publikus. Közzétenni csak az `npm run build:public` kimenetét (`_site/`) szabad.
