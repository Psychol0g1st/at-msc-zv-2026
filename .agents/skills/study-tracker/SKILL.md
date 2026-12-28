---
name: study-tracker
description: >-
  A 17 napos záróvizsga-felkészülés előrehaladásának, közlekedésilámpa-
  státuszainak és ismétlési esedékességeinek nyomon követése a progress.json
  alapján. Használd haladás rögzítésére, napi terv készítésére vagy állapotjelentésre.
---

# Study Tracker (17 napos AT MSc felkészülés)

## Állapotfájl
- `progress.json` (helyi, `.gitignore`-ban; semleges alap: `data/topics.json`)
- Vizsga határidő: `2027-01-13T08:00:00+01:00`

## Státusz-szabályok (közlekedésilámpa)
- `unseen`: még nem volt aktív felidézés (csak olvasás nem számít felidézésnek!)
- `red`: `<60%` találat, elakadás kulcsfogalomnál, vagy szóbeli rubrika `<= 8/16`
- `amber`: `60–80%` találat, bizonytalan megfogalmazás / képletfeltétel, vagy `9–12/16`
- `green`: `>80%` találat ÉS folyékony szóbeli előadás keresztkérdésekkel (`13–16/16`)

## Frissítési szabályok
1. Ha a felhasználó a HTML hubból exportált JSON-t tölt vissza, először olvasd be és fésüld össze az újabb `updatedAt` / `lastReviewed` időbélyegekkel (ne törölj korábbi naplót!).
2. Napi javaslat adásakor:
   - Elsőbbség: lejárt `nextDue` + `red` tételek.
   - Keverés (interleaving): ne csak egyetlen blokkból (pl. csak jogból) álljon a nap; keverj elméleti (E) és gyakorlati (G) témát.
   - A 17 napos hajrában az **utolsó 48 órában** ne kezdj új nagy levezetést: csak `red`/`amber` kalibráció, összehasonlító táblázatok és rövid szóbeli próbák.
3. A tanulóoldal ugyanezt a szerkezetet menti (Beállítások, „Haladás mentése fájlba”), és a `progress.json` oda be is tölthető. Az oldal saját mezőit (`cardStates`, `days`, `settings`, `subtopics[].quiz`, `subtopics[].qa`) ne töröld.
