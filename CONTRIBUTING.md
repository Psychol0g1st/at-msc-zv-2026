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

## Rövidítés hozzáadása

A rövidítések a `data/abbreviations.yaml` fájlban vannak, betűrendben:

```yaml
- term: SP
  full: Service Provider
  hu: szolgáltató
  note: Az a fél, amelynek a szolgáltatását el akarod érni. A hitelesítést az identitásszolgáltatóra bízza.
  in: [E1, E2.4]
```

- A szövegekben semmit nem kell megjelölni, az építés minden előfordulást megtalál.
- Az `in` csak akkor kell, ha ugyanaz a betűszó máshol mást jelent. Tétel, altétel vagy kártya azonosítója lehet.
- Az építés kiírja, ha egy nagybetűs szónak nincs magyarázata. Ha nem rövidítés, írd be a `data/_abbr_ignore.txt` fájlba.
- Kérdésben a buborék csak a válasz felfedése után jelenik meg, hogy ne árulja el a megoldást.

Ellenőrzés: `python3 scripts/validate_content.py --abbr`

## Alapfogalmak és szemléltető ábrák

- A `data/foundations.yaml` az előismeretek szótára. Az `id` a fogalom hivatkozásában szerepel, ezért meglévőt ne nevezd át. A `subs` csak azokat az altételeket sorolja, amelyek megértéséhez kell a fogalom. A `short` a buborék rövid szövege, az `explain` a magyarázat, az `example` egy saját, ellenőrizhető példa.
- A `forms` a szövegben jelölhető konkrét szóalakokat adja meg. Kerüld a túl általános alakokat, például a „feltétel” szót, ha többféle feltételről lehet szó. Az első találat kap aláhúzást az adott szövegrészben, kódba és képletbe nem kerül jelölés.
- A `data/visualizations.yaml` kapcsolja az ábrákat a leckékhez. Egy ábrához kell cím, megfigyelési feladat (`lead`) és tanulság (`takeaway`). A `kind` egy statikus ábratípust, a `view` egy interaktív komponenst választ a `web/src/visuals/` mappából. Az ábrán csak annyi adat legyen, amennyi segít megérteni a tanulságot.
- Az Aldine-kidolgozást ne másold ide. Az alapok és az ábrák önálló kiegészítések, a publikus változatban is szerepelnek. Az építés ellenőrzi a kapcsolódó altétel-azonosítókat és a lefedettséget. A böngészős próba a képleteket, a tördelést és a fő interakciókat is ellenőrzi.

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
