import type { ComponentType } from "react";
import { content } from "../lib/content";
import { Bounds } from "./Bounds";
import { Climb } from "./Climb";
import { Clusters } from "./Clusters";
import { Fit } from "./Fit";
import { Rotate } from "./Rotate";
import { Threshold } from "./Threshold";
import { Uptime } from "./Uptime";

export type Lab = { id: string; title: string; goal: string; subs: string[]; view: ComponentType };

export const LABS: Lab[] = [
  { id: "hozzaferes", title: "Engedélyezed?", goal: "Tíz kérés, két modell: Bell–LaPadula és Biba szerint döntesz.", subs: ["E1.5"], view: Bounds },
  { id: "lepeshossz", title: "Le a völgybe", goal: "Válassz lépéshosszt, hogy a gradiens módszer gyorsan célba érjen.", subs: ["E3.3", "E3.4", "E5.3"], view: Climb },
  { id: "tultanulas", title: "Görbeillesztés", goal: "Állítsd be a fokszámot és a regularizációt, hogy új adaton is jó legyen a modell.", subs: ["E3.7", "E4.2"], view: Fit },
  { id: "kuszob", title: "Hol húzod meg a határt?", goal: "Egy modell, két feladat: más küszöb kell a szűréshez és a drága beavatkozáshoz.", subs: ["E4.4"], view: Threshold },
  { id: "k-kozep", title: "Te teszed le a középpontokat", goal: "Találd meg a legjobb klaszterezést, aztán ragadj be szándékosan egy rosszba.", subs: ["E4.6"], view: Clusters },
  { id: "fokomponens", title: "Forgasd be a tengelyt", goal: "Szemre add meg az első főkomponens irányát.", subs: ["E6.3", "G4.2"], view: Rotate },
  { id: "rendelkezesre-allas", title: "Elég lesz a kilencesekből?", goal: "Tervezz rendszert, amely a legkisebb költséggel tartja a vállalt rendelkezésre állást.", subs: ["G1.5", "G1.6"], view: Uptime },
];

export type GameRef = { id: string; title: string; kind: string; subs: string[] };
export const ALL_GAMES: GameRef[] = [
  ...LABS.map((l) => ({ id: l.id, title: l.title, kind: "Kísérlet", subs: l.subs })),
  ...content.games.sort.map((g) => ({ id: g.id, title: g.title, kind: "Melyik ez?", subs: g.subs })),
  ...content.games.order.map((g) => ({ id: g.id, title: g.title, kind: "Rakd sorba", subs: g.subs })),
];
export const gamesFor = (sub: string) => ALL_GAMES.filter((g) => g.subs.includes(sub));
