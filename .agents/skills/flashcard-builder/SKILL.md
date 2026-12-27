---
name: flashcard-builder
description: >-
  Atomi magyar tanulókártyák készítése és szinkronizálása az egységes
  data/cards.json forrásból az Anki (.apkg, genanki) és az interaktív HTML
  tanulóhub felületére. Használd új kártyák generálásakor vagy frissítésekor.
---

# Flashcard Builder (Anki + HTML Hub egy forrásból)

## Architektúra (Single Source of Truth)
- **Kanonikus kártyaforrás:** `data/cards.json`
- **Anki generátor:** `scripts/build_anki.py` (`genanki`, `uv run --with genanki`)
- **Interaktív HTML hub generátor:** `scripts/build_site.py` (beágyazza `data/*.json` adatait a `study-hub/index.html`-be)

## Kártyaszerkesztési szabályok
1. **Atomi elv:** 1 kártya = 1 konkrét tény, képlet, különbség, feltétel vagy jogszabályi határ. Kerüld a féloldalas esszékártyákat.
2. **Stabil ID:** minden kártya kötelezően kap egy állandó `id` mezőt (pl. `e3-004`, `g5-012`), amelyből a `genanki` determinisztikus GUID-ot képez — így újrageneráláskor Anki frissíti, nem duplikálja a kártyát!
3. **Matematika (MathJax):** inline `\( ... \)`, kiemelt `\[ ... \]`. Ne használj `$ ... $` határolókat Anki-kompatibilitás miatt!
4. **Magyar UTF-8 és naprakészség:** pontos ékezetek (`áéíóöőúüű`). Ha egy állítás elavult és van újabb szabály, mindkettőt tüntesd fel röviden (pl. „régen: ... | 2026-tól: ...”).
5. **Ábrák és egyenlőtlenségek:** ne használj CDN-es Mermaid JS-t Anki-kártyán belül; csak helyi, előre renderelt SVG/PNG vagy HTML táblázat/egyenlet. A HTML-tageken (`<b>`, `<i>`, `<br>`, `<code>`) kívüli `<` és `>` jeleket `&lt;` / `&gt;` alakban írd!
6. **Címkézés:** minden kártyán `topic` (`E1`..`E6`, `G1`..`G7`), `subtopic`, `difficulty` (`1`–`3`), `type` (`def` | `formula` | `compare` | `law` | `trap`), `tags`.

## Rebuild lépés
Kártyamódosítás után mindig futtasd:
```bash
uv run --with genanki python3 scripts/build_anki.py
python3 scripts/build_site.py
```
és ellenőrizd, hogy `data/cards.json` érvényes JSON, nincs duplikált `id`, és a HTML + `.apkg` frissült.
