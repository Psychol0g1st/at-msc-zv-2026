---
name: tex-fact-check
description: >-
  A ZV_2026_AT_MSc Aldine projekt és a helyi sources/aldine_main.tex ellenőrzése
  a hivatalos tételsor, képletek, magyar/EU jogszabályok és aktuális
  szoftververziók alapján. Használd tényellenőrzésnél és Aldine review-kommentek írásakor.
---

# TeX Fact Check (Aldine Review & Javaslatkészítő)

## Alapszabály
- **Alapértelmezés szerint SOHA ne írd felül közvetlenül az Aldine `main.tex`-et**, amíg a felhasználó külön nem kéri!
- Javaslatokat **`aldine` `add_comment`** hívással vegyél fel, pontos idézett szöveggel (`quote`) és sorszámmal.
- **Elavult tények megőrzése:** ha egy régebbi tananyagbeli/szabálybeli adat már megváltozott, ne töröld ki — jelezd kommentben/javaslatban az eredeti mondat megtartásával és egy tömör *„Frissebb változás (2025–2026): …”* kiegészítéssel.

## Ellenőrzési lista tételenként
1. **Hivatalos tételsor-lefedettség:** minden pontosvesszővel elválasztott altétel ellenőrzése `AT MSc_tételsor_magyar_2023.pdf` alapján.
2. **Matematikai precizitás:** dimenziók, előjelek, szummahatárok, konvexitási/invertálhatósági/pozitív definitségi feltételek, bias-elemek kezelése.
3. **Jogszabályi és szabvány-ellenőrzés:** webes források alapján mindig ellenőrizd külön a **magyar** (pl. Btk., Infotv., Kiberbiztonsági tv., Dáptv., e-személyi/DÁP) és az **EU/nemzetközi** (GDPR, ePrivacy, NIS2, DORA, CRA, PLD, AI Act, NIST, ISO, IEEE) változásokat, pontos törvényszámmal és dátummal.
4. **Szoftververziók:** ellenőrizd a nagyobb 2024–2026-os váltásokat (pandas 3.0, Keras 3, LiteRT, Python no-GIL, Java SecurityManager, .NET CAS).
5. **Forráshivatkozás:** minden kommenthez add meg a rövid forrásmegjelölést / dátumot, és rögzítsd az ellenőrzött állapotot (pl. helyi `AUDIT_ES_ESZKOZOK.md`-ben vagy Aldine kommentben).
