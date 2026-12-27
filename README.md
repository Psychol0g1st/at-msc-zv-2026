# AT MSc (2023) Záróvizsga — Tanulóhub és Anki-pakli

Közös, nyílt felkészülési repó a Debreceni Egyetem Informatikai Kar **Adattudomány MSc (2023)** záróvizsgájára (**2027. január 13. 8:00**).

- **Élő webes tanulóhub:** https://psychol0g1st.github.io/at-msc-zv-2026/
- **Közvetlen Anki-pakli letöltés:** https://psychol0g1st.github.io/at-msc-zv-2026/AT_MSc_ZV_2026.apkg
- **Közreműködés (új kártyák, UI, PR):** lásd [CONTRIBUTING.md](CONTRIBUTING.md)
- **17 napos felkészülési terv:** lásd [TANULASI_TERV.md](TANULASI_TERV.md)

## Mit tartalmaz az oldal?
- Mind a **13 tétel (E1–E6, G1–G7)** és **98 altétel** közlekedésilámpa-követéssel (`localStorage` + JSON export/import — mindenkinek saját helyi állapota marad!)
- **78 atomi magyar tanulókártya** FSRS-stílusú ütemezéssel + KaTeX képletrendereléssel + letölthető **Anki `.apkg`** (13 altétel-pakli)
- **Szóbeli vizsgaszimulátor** (vak tételhúzó, 10+10 perces időmérő, Feynman-ellenőrzőlista, tipikus szóbeli csapdák, 4 szempontos rubrika)
- **7 összehasonlító mátrix** (cellaelrejtős gyakorló móddal)
- **17 napos ütemterv** (dec. 28. – jan. 13.)

## Mappaszerkezet
- `data/` — kanonikus JSON források (`cards.json`, `matrices.json`, `feynman.json`, `plan.json`, `topics.json`)
- `study-hub/template.html` — az egyfájlos HTML/JS/CSS sablon
- `scripts/` — `build_anki.py` (`.apkg`) és `build_site.py` (`index.html`)
- `.github/workflows/pages.yml` — automatikus validálás, build és GitHub Pages deploy
- `.agents/skills/` — 4 projekt-skill (`oral-examiner`, `flashcard-builder`, `study-tracker`, `tex-fact-check`)

*(A közös `main.tex` az Aldine-ban van, a személyes `progress.json` és a hivatalos PDF `.gitignore`-ban marad.)*

## Helyi build
```bash
uv run --with genanki python3 scripts/build_anki.py
python3 scripts/build_site.py
```

## Anki 17 napos FSRS beállítás
- Kapcsold be az **FSRS**-t → **Desired Retention: `0.95`**
- Learning / Relearning step: `15m` / `15m`
- **Maximum Interval:** hagyhatod magasan (`365`), NE csökkentsd 17 napra!
- Az új kártyák bevitelét fejezd be **január 4-ig (8. nap)**; az utolsó 48 órában használj **Filtered Deck**-et (*reschedule* kikapcsolva).
