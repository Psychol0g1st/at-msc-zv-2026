# AT MSc (2023) záróvizsga: tanulóoldal és Anki-pakli

Közös felkészülési repó a Debreceni Egyetem Informatikai Kar Adattudomány MSc (2023) záróvizsgájára. A vizsga 2027. január 13-án 8:00-kor lesz.

- Élő oldal: https://psychol0g1st.github.io/at-msc-zv-2026/
- Anki-pakli: https://psychol0g1st.github.io/at-msc-zv-2026/AT_MSc_ZV_2026.apkg
- Ütemterv: [TANULASI_TERV.md](TANULASI_TERV.md)
- Miért így tanulunk: [docs/TANULASMODSZERTAN.md](docs/TANULASMODSZERTAN.md)
- Közreműködés: [CONTRIBUTING.md](CONTRIBUTING.md)

## Mi van az oldalon

| Oldal | Mire való |
|---|---|
| Ma | A következő lecke, az esedékes kártyák, a visszakérdezésre váró altételek |
| Tételek | A 13 tétel, alatta a 98 altétel leckéje |
| Lecke | Egyszerű magyarázat, kidolgozott példa, ábrák és kísérletek, lenyitható alapfogalmak, önellenőrzés. Helyben az Aldine-szöveg is olvasható |
| Kártyák | 450 kártya FSRS-6 ütemezéssel: 250 az alappakliban, 200 a mélyítőben |
| Játékok | Hét kísérlet (küszöb, lépéshossz, túltanulás, K-közép, PCA, hozzáférés, rendelkezésre állás), 30 válogató és 22 sorrendjáték |
| Felelet | Tételhúzás, vázlat, felelet, bizottsági kérdések, értékelés |
| Pomodoro | 25/5 és 50/10 perces gyorsbeállítás, vagy saját tanulási és szünetidők. Számolja a napi köröket |
| Fogalomtár | Kereshető szakfogalmak és rövidítések, külön Alapok nézet rövid magyarázattal, példával és kapcsolódó leckékkel |
| Összehasonlítás, Ütemterv | Eltakarható táblázatok, napi terv |

Az **Alapok** a tétel és a lecke alatt nyitható le. A szaggatottan aláhúzott fogalmak rámutatásra vagy koppintásra magyarázatot adnak. Az **Ábrák és kísérletek** között például állítható egyenes és hibagörbe, mátrixszorzás és a normális eloszlás szélei szerepelnek. Ezek kiegészítések, nem részei az Aldine-kidolgozásnak.

A haladás és az egyéni Pomodoro-idők a böngészőben maradnak. Másik gépre a Beállítások oldalon lehet átvinni őket fájlban. Az új Pomodoro-idők a következő tanulókörtől érvényesek.

A leckék, a feleletvázlatok, a táblázatok és a felfedett kártyaválaszok a másolás gombbal Markdownként kerülnek a vágólapra. A képletek LaTeX-formában maradnak, a listák, táblázatok és kódblokkok szerkezete is megmarad. A helyi változatban az Aldine-szöveget külön gombbal másolhatod; az ábrák nem kerülnek a vágólapra.

## Két változat készül

| | Helyi (`npm run build`) | Publikus (`npm run build:public`) |
|---|---|---|
| Kimenet | `study-hub/index.html` | `_site/index.html` |
| Aldine-szöveg a leckék mellett | igen | nem |

A közös `main.tex` nem nyilvános, ezért a szövege nem kerül a repóba és a publikus oldalra. A `study-hub/index.html` fájlt ne tedd ki sehova. Megnyitni elég duplakattintással, internet nélkül is működik.

## Építés

Kell hozzá Node 24 és Python 3 (`pyyaml`), az Anki-paklihoz `uv`.

```bash
npm ci --prefix web
python3 scripts/validate_content.py                         # leckék és kártyák ellenőrzése
npm run build --prefix web                                  # helyi oldal
uv run --with genanki python3 scripts/build_anki.py         # Anki-pakli
(cd web && node smoke.mjs ../study-hub/index.html)          # böngészős próba
```

Friss Aldine-szöveg letöltése (csak annak, akinek van hozzáférése):

```bash
python3 scripts/sync_aldine.py
```

A szkript a végén kiírja, melyik altétel szövege változott. Ezek leckéjét érdemes átnézni.

## Mappák

- `data/lessons/`: leckék tételenként, YAML-ben. Az írás szabályai: `data/lessons/AUTHORING.md`
- `data/cards/`: kártyák tételenként, YAML-ben
- `data/abbreviations.yaml`: a rövidítések szótára. Ebből készül a szövegben rámutatásra (telefonon koppintásra) nyíló buborék is
- `data/games/`: a válogató és a sorrendjátékok kérdései. A kísérletek kódja: `web/src/games/`
- `data/*.json`: tételek, ütemterv, összehasonlító táblázatok, feleletlisták
- `web/`: az oldal forrása (React, Tailwind, Lucide)
- `scripts/`: ellenőrzés, Anki-építés, Aldine-szinkron
- `.agents/skills/`: a projekt AI-skilljei

## Anki-beállítás

- FSRS bekapcsolva, Desired Retention 0,90. Ha marad időd, az utolsó napokra emelheted 0,95-ig, de az jóval több ismétlés.
- Learning és relearning lépés: `15m`.
- Új kártya január 4-ig jöjjön, utána csak ismétlés.
- Az `alap` címkéjű kártyákkal kezdj, a `melyito` ráér.
