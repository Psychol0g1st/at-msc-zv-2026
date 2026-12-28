# Közreműködés

## Mi kerülhet a repóba, és mi nem

Kerülhet: leckék, kártyák, táblázatok, az oldal forrása, szkriptek.

Nem kerülhet: a `main.tex` vagy belőle generált szöveg (`sources/`, `data/source/`), a hivatalos PDF, a személyes `progress.json`. A `.gitignore` és a CI is figyeli ezeket.

## Lecke javítása

1. Nyisd meg a tétel fájlját, például `data/lessons/E3.yaml`, és keresd meg az altételt (`id: E3.7`).
2. Írd át a szöveget. A mezők jelentése és a stílus szabályai a `data/lessons/AUTHORING.md` fájlban vannak, a követendő minta a `_minta.yaml`.
3. Futtasd: `python3 scripts/validate_content.py E3`

## Kártya hozzáadása vagy javítása

A kártyák a `data/cards/<tétel>.yaml` fájlokban vannak:

```yaml
- id: e3-039
  sub: E3.7
  type: why
  tier: 2
  difficulty: 2
  tags: [regularizacio]
  front: |-
    Miért nem regularizáljuk a \(\theta_0\) paramétert?
  back: |-
    Mert csak **eltolja** a jóslatot, a modell bonyolultságát nem növeli.
  explain: |-
    A büntetés a nagy súlyokat húzza nulla felé. Ha \(\theta_0\)-t is büntetnénk, a modell az adatok átlagos szintjét sem tudná eltalálni.
```

- Az `id` állandó. Ebből ismeri fel az Anki a kártyát, ezért meglévőt ne írj át, és törölt azonosítót ne használj újra.
- `tier: 1` az alappakli, `tier: 2` a mélyítő.
- Egy kártya egy dolgot kérdez. A `back` a rövid válasz, az `explain` mondja meg, miért van így.
- Képlet: `\( ... \)` a sorban, `\[ ... \]` külön sorban. Dollárjel nem.
- A szövegblokk (`|-`) miatt sem a visszaperjelet, sem az idézőjelet nem kell külön jelölni.

## Játék bővítése

A „Melyik ez?” és a „Rakd sorba” játékok a `data/games/*.yaml` fájlokban vannak, a szabályok a `data/games/AUTHORING.md`-ben. Ellenőrzés: `python3 scripts/validate_content.py --games`. Csak olyan helyzetet írj bele, amelyre egyetlen válasz védhető.

## Az oldal módosítása

```bash
npm ci --prefix web
npm run dev --prefix web
```

Az oldalak a `web/src/pages/` mappában vannak, a színek és a betűk a `web/src/index.css` elején. A tárolt haladás szerkezetét (`web/src/lib/state.ts`) csak bővíteni szabad, különben elveszik, amit a többiek eddig tanultak.

## Beküldés

1. Készíts ágat, például `kartyak-e1`.
2. Futtasd az ellenőrzőt és a böngészős próbát (lásd README).
3. Nyiss pull requestet. A CI ugyanezeket lefuttatja, összefésülés után pedig frissíti az élő oldalt és az Anki-paklit.
