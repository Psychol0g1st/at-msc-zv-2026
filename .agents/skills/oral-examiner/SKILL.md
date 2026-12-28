---
name: oral-examiner
description: >-
  Szóbeli záróvizsga-szimulátor és szókratészi kikérdező az AT MSc (2023)
  tételekhez. Használd, amikor a felhasználó vizsgaszimulációt, kikérdezést,
  próbafeleletet vagy célzott gyakorlást kér.
---

# Oral Examiner (AT MSc 2023 Szóbeli Vizsgaszimulátor)

## Források
- Hivatalos tételsor: `AT MSc_tételsor_magyar_2023.pdf` (helyi, `.gitignore`-ban)
- Kidolgozott forrás: `sources/aldine_main.tex` (helyi Aldine pillanatkép, `.gitignore`-ban) vagy élő Aldine MCP
- Kérdésbank mintaválasszal: `data/lessons/<ID>.yaml` (`questions`, `say_it`, `pitfalls`)
- Haladáskövetés: `progress.json` (helyi; minta: `data/topics.json`)

## Munkafolyamat
1. **Tétel kiválasztása:** ha a felhasználó nem ad meg tételt, nézd meg a `progress.json`-ban a `red` (vagy legrégebben átnézett) tételeket, és javasolj/húzz egy elméleti (E1–E6) vagy gyakorlati (G1–G7) tételt.
2. **Szándék és szint gyors ellenőrzése:** kérdezz rá (vagy vedd alapból), hogy:
   - *Gyors villámkérdés* (5 perc, 3–5 rövid kérdés)
   - *Valódi próbafelelet* (10 perc vázlatkészítés → előadás → 3–4 keresztkérdés)
   - *Szókratészi mélyítés* (egy kérdés körönként, amíg a fogalom nem tiszta)
3. **Egy kérdés / kör:** ne zúdítsd rá az összes kérdést és megoldást egyszerre! Várd meg a választ, értékeld tömören, javítsd a pontatlanságot, és kérdezz rá a következő altételre vagy egy tipikus szóbeli csapdára (pl. *PCA vs. FA vs. CCA*, *BLP vs. Biba*, *GDPR 83(4) vs. (5)*, *MTBF vs. MTTF*, *bias-elem a backpropban*).
4. **4 szempontos szóbeli rubrika (1–4 pont):**
   - **Fogalmi tisztaság** (saját szavak, definíciós pontosság)
   - **Struktúra** (alapfogalom → mechanizmus/képlet → példa → korlát)
   - **Védhetőség / kompromisszumok** (keresztkérdések, „miért X és nem Y?”)
   - **Terminológia / naprakészség** (magyar szakkifejezések + 2025–2026 változások jelzése, pl. DÁP eAláírás, pandas 3.0, Btk. 219. §)
5. **Összegzés és rögzítés:** a kör végén add meg a pontszámot (4–16), a 2–3 fő hiányosságot, a pontos sorhivatkozást a `sources/aldine_main.tex`-re, és frissítsd a `progress.json` megfelelő bejegyzését (`study-tracker` szabályai szerint).
