# Közreműködési útmutató (CONTRIBUTING)

Köszönjük, hogy bővíted az **AT MSc (2023) záróvizsga** tanulóhubot és Anki-paklit!

## Mi van itt — és mi nincs?
- **Ebben a repóban:** kártyák (`data/cards.json`), összehasonlító mátrixok (`data/matrices.json`), Feynman-ellenőrzőlisták (`data/feynman.json`), ütemterv (`data/plan.json`), téma-alapadat (`data/topics.json`), a generátor scriptek (`scripts/`), a weboldal sablon (`study-hub/template.html`) és a 4 AI-ügynök skill (`.agents/skills/`).
- **Aldine-ban (külön):** a közös `main.tex` kidolgozás — ide **ne** commitolj `main.tex`-et, PDF-et vagy személyes `progress.json`-t (a `.gitignore` védi ezeket).
- **Automata build:** minden `main`-re kerülő push/PR-merge után a GitHub Actions (`.github/workflows/pages.yml`) ellenőrzi a JSON-okat és a JS-szintaxist, újragenerálja az `index.html`-t és a `AT_MSc_ZV_2026.apkg`-t, majd frissíti a [GitHub Pages oldalt](https://psychol0g1st.github.io/at-msc-zv-2026/).

## Új kártya hozzáadása (`data/cards.json`)
1. Válassz **egyedi, állandó `id`-t**, pl. `"e3-007"` vagy `"g5-008"`. **Ne írd át** a meglévő kártyák `id`-ját, mert ebből képződik az Anki stabil GUID (így újrageneráláskor frissíti, nem duplikálja a kártyát!).
2. Mezők:
   ```json
   {
     "id": "e3-007",
     "topic": "E3",
     "subtopic": "Regularizáció",
     "type": "trap",
     "difficulty": 2,
     "tags": ["ridge", "lasso"],
     "front": "Miért nem regularizáljuk a \\(\\theta_0\\) bias paramétert?",
     "back": "Mert a bias csak eltolja a döntési határt, nem növeli a modell bonyolultságát / oszcillációját.",
     "note": "Képletben a szumma \\(j=1\\)-től indul!"
   }
   ```
3. **Fontos formázási szabályok:**
   - **Típusok (`type`):** `def`, `formula`, `compare`, `law`, `trap`, `update`
   - **Nehézség (`difficulty`):** `1`, `2` vagy `3`
   - **Matematika (MathJax + KaTeX):** kizárólag `\\( ... \\)` (inline) és `\\[ ... \\]` (kiemelt) határolót használj (JSON-ban dupla backslash!).
   - **Kisebb/nagyobb jelek:** `front`/`back`/`note` mezőkben a HTML-tageken (`<b>`, `<i>`, `<br>`, `<code>`) kívüli `<` és `>` jeleket **`&lt;` / `&gt;`** alakban írd! (A `build_anki.py` ezt automatikusan ellenőrzi és hibát dob, ha kimarad.)
   - **2025–2026 frissítések:** ha egy régebbi tananyagbeli szabály változott, hagyd benne röviden a régit és jelöld az újat (`"type": "update"`).

## Helyi előnézet és ellenőrzés
```bash
uv run --with genanki python3 scripts/build_anki.py
python3 scripts/build_site.py
```
Ez legenerálja a `dist/AT_MSc_ZV_2026.apkg` és a `study-hub/index.html` fájlokat (mindkettő `.gitignore`-ban van, ne commitold őket!).

## Pull Request folyamat
1. Készíts egy rövid branchet (pl. `cards-e1-e2`).
2. Szerkeszd a `data/*.json` vagy `study-hub/template.html` fájlt.
3. Futtasd le helyben a fenti két parancsot (vagy nyiss PR-t — a CI automatikusan lefut és validál!).
4. Merge után ~1 perc múlva frissül az élő oldal és a letölthető `.apkg`.

## Saját AI-ügynök skillek (`.agents/skills/`)
Ha Antigravity / Claude / Codex típusú ügynököt használsz ebben a repóban, a `.agents/skills/` alatti 4 skill (`oral-examiner`, `flashcard-builder`, `study-tracker`, `tex-fact-check`) automatikusan segít kártyákat generálni, szóbeliztetni és követni a haladást.
