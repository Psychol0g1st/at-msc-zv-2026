import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { recordGame } from "../lib/state";
import { cx, shuffle } from "../lib/util";
import { Verdict } from "./kit";

const SECRET = ["nyilvános", "bizalmas", "titkos", "szigorúan titkos"];
const TRUST = ["ellenőrizetlen", "átnézett", "jóváhagyott", "hitelesített"];
const WHO = ["Anna", "Bence", "Csilla", "Dani", "Eszter", "Feri"];
const WHAT = ["jelentést", "naplót", "szerződést", "táblázatot", "tervet"];
type Round = { model: "blp" | "biba"; op: "read" | "write"; s: number; o: number; who: string; what: string };

const allowed = ({ model, op, s, o }: Round) => (model === "blp" ? (op === "read" ? s >= o : s <= o) : op === "read" ? s <= o : s >= o);

/** Tíz eset: mindkét modell, mindkét művelet, fele-fele arányban engedett és tiltott. */
function deal(): Round[] {
  const all = (["blp", "biba"] as const).flatMap((model) => (["read", "write"] as const).flatMap((op) => [0, 1, 2, 3].flatMap((s) => [0, 1, 2, 3].map((o): Round => ({ model, op, s, o, who: WHO[(s * 5 + o * 3 + model.length) % WHO.length], what: WHAT[(s + o * 2 + op.length) % WHAT.length] })))));
  const used = new Set<Round>();
  const take = (ok: (r: Round) => boolean) => {
    const r = shuffle(all.filter((x) => !used.has(x) && ok(x)))[0];
    used.add(r);
  };
  for (const model of ["blp", "biba"]) for (const op of ["read", "write"]) for (const want of [true, false]) take((r) => r.model === model && r.op === op && r.s !== r.o && allowed(r) === want);
  take((r) => r.s === r.o);
  take((r) => !allowed(r));
  return shuffle([...used]);
}

function reason(r: Round) {
  const names = r.model === "blp" ? SECRET : TRUST;
  if (r.s === r.o) return "Azonos szinten az olvasás és az írás is szabad, mindkét modellben.";
  const up = r.o > r.s;
  if (r.model === "blp") {
    if (r.op === "read") return up ? `Felfelé olvasna: a ${names[r.o]} tartalom olyanhoz jutna, akinek nincs rá engedélye.` : "Lefelé olvas, ezzel semmi nem szivárog ki.";
    return up ? "Felfelé ír. A titok nem jut lejjebb, ezért a modell engedi, bár a felső szint adatát így el is ronthatja: ez a vakírás." : `Lefelé írna: ami ${names[r.s]} szinten van a fejében vagy a programjában, átkerülhetne a ${names[r.o]} szintre.`;
  }
  if (r.op === "read") return up ? "Megbízhatóbb forrásból olvas, ettől nem romlik a saját munkája." : `Lefelé olvasna: ${names[r.o]} adatra építené a ${names[r.s]} szintű munkáját.`;
  return up ? `Felfelé írna: ${names[r.s]} szintről módosítana ${names[r.o]} adatot.` : "Kevésbé megbízható helyre ír, ezzel a fontosabb adatot nem rontja el.";
}

export function Bounds() {
  const [rounds, setRounds] = useState(deal);
  const [i, setI] = useState(0);
  const [said, setSaid] = useState<boolean | null>(null);
  const [score, setScore] = useState(0);
  const r = rounds[i];

  if (!r) {
    return (
      <div className="grid gap-5">
        <p className="font-serif text-2xl font-semibold">{score} / {rounds.length}</p>
        <Verdict ok={score >= 8}>
          <p><b>Bell–LaPadula</b> a titkot őrzi: nem olvashatsz felfelé, nem írhatsz lefelé.</p>
          <p><b>Biba</b> az adat megbízhatóságát őrzi, ezért pont fordított: nem olvashatsz lefelé, nem írhatsz felfelé.</p>
        </Verdict>
        <button type="button" className="btn btn-main w-fit" onClick={() => { setRounds(deal()); setI(0); setScore(0); setSaid(null); }}>Új tíz kérés</button>
      </div>
    );
  }
  const names = r.model === "blp" ? SECRET : TRUST;
  const ok = allowed(r);
  const answer = (v: boolean) => { setSaid(v); if (v === ok) setScore(score + 1); };
  const next = () => { if (i + 1 === rounds.length) recordGame("hozzaferes", score, rounds.length); setI(i + 1); setSaid(null); };

  return (
    <div className="grid gap-6">
      <p className="text-sm text-muted">{i + 1}. kérés a {rounds.length} közül, eddig {score} jó</p>
      <div className="max-w-2xl rounded-lg border border-line bg-surface px-5 py-6 sm:px-8">
        <p className="font-serif text-xl font-semibold">{r.model === "blp" ? "Bell–LaPadula-modell" : "Biba-modell"}</p>
        <p className="mt-3 text-lg">
          {r.who} szintje <b>{names[r.s]}</b>. {r.op === "read" ? "El akar olvasni" : "Módosítani akar"} egy <b>{names[r.o]}</b> {r.what}.
        </p>
        <ol className="mt-5 grid gap-1 text-sm" aria-label="Szintek felülről lefelé">
          {[3, 2, 1, 0].map((l) => (
            <li key={l} className={cx("grid grid-cols-[9rem_minmax(0,1fr)] rounded-sm px-3 py-1.5", l === r.s || l === r.o ? "bg-tint" : "bg-sunken text-muted")}>
              <span>{names[l]}</span>
              <span className="font-semibold">{[l === r.s && r.who, l === r.o && "az irat"].filter(Boolean).join(" és ")}</span>
            </li>
          ))}
        </ol>
      </div>
      {said === null ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-main" onClick={() => answer(true)}>Engedélyezem</button>
          <button type="button" className="btn" onClick={() => answer(false)}>Megtagadom</button>
        </div>
      ) : (
        <>
          <Verdict ok={said === ok}>
            <p><b>{said === ok ? "Jól döntöttél." : `Nem ez a helyes: a modell ${ok ? "engedi" : "tiltja"}.`}</b> {reason(r)}</p>
          </Verdict>
          <button type="button" autoFocus className="btn btn-main w-fit" onClick={next}>{i + 1 === rounds.length ? "Eredmény" : "Következő"} <ArrowRight size={17} /></button>
        </>
      )}
    </div>
  );
}
