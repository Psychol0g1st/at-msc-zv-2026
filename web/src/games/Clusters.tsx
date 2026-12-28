import { useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import { recordGame } from "../lib/state";
import { Board, hu, seeded, Stat, Tasks, Verdict } from "./kit";

type P = [number, number];
type Task = "best" | "stuck";
const rnd = seeded(7);
const blob = (cx: number, cy: number, n: number): P[] => Array.from({ length: n }, () => [cx + (rnd() + rnd() - 1) * 52, cy + (rnd() + rnd() - 1) * 46]);
const POINTS: P[] = [...blob(130, 95, 9), ...blob(235, 205, 9), ...blob(470, 120, 12)];
const COLORS = ["var(--c-accent)", "var(--c-amber)", "var(--c-red)"];

const d2 = (a: P, b: P) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
const assign = (cs: P[]) => POINTS.map((p) => cs.reduce((b, c, i) => (d2(p, c) < d2(p, cs[b]) ? i : b), 0));
const move = (cs: P[], a: number[]): P[] => cs.map((c, i) => {
  const own = POINTS.filter((_, j) => a[j] === i);
  return own.length ? [own.reduce((s, p) => s + p[0], 0) / own.length, own.reduce((s, p) => s + p[1], 0) / own.length] : c;
});
const cost = (cs: P[], a: number[]) => POINTS.reduce((s, p, j) => s + d2(p, cs[a[j]]), 0) / POINTS.length / 100;
function converge(cs: P[]) {
  for (let i = 0; i < 50; i++) {
    const n = move(cs, assign(cs));
    if (n.every((c, j) => d2(c, cs[j]) < 1e-9)) break;
    cs = n;
  }
  return cost(cs, assign(cs));
}

export function Clusters() {
  const [task, setTask] = useState<Task>("best");
  const [cs, setCs] = useState<P[]>([]);
  const [a, setA] = useState<number[] | null>(null);
  const [log, setLog] = useState<number[]>([]);
  const [end, setEnd] = useState(false);
  const [done, setDone] = useState<Set<string>>(new Set());
  const top = useMemo(() => {
    let b = Infinity;
    for (let i = 0; i < POINTS.length; i++) for (let j = 0; j < i; j++) for (let k = 0; k < j; k++) b = Math.min(b, converge([POINTS[i], POINTS[j], POINTS[k]]));
    return b;
  }, []);
  const now = log[log.length - 1];
  const optimal = end && now <= top * 1.001;
  const win = end && (task === "best" ? optimal : !optimal);
  const reset = () => { setCs([]); setA(null); setLog([]); setEnd(false); };

  const step = () => {
    if (!a || a.length === 0) {
      const n = assign(cs);
      setA(n);
      setLog([...log, cost(cs, n)]);
      return;
    }
    const moved = move(cs, a);
    const n = assign(moved);
    const still = moved.every((c, i) => d2(c, cs[i]) < 1e-9);
    setCs(moved);
    setA(n);
    if (!still) { setLog([...log, cost(moved, n)]); return; }
    setEnd(true);
    const good = cost(moved, n) <= top * 1.001;
    if ((task === "best") === good && !done.has(task)) {
      const s = new Set(done).add(task);
      setDone(s);
      recordGame("k-kozep", s.size, 2);
    }
  };

  return (
    <div className="grid gap-6">
      <Tasks value={task} done={done} onChange={(v) => { setTask(v); reset(); }} tasks={[{ id: "best", label: "Találd meg a legjobbat" }, { id: "stuck", label: "Ragadj be" }]} />
      <p className="max-w-[68ch] text-lg">{task === "best" ? "Kattints háromszor az ábrára: ide kerülnek a kezdő középpontok. Utána léptesd az algoritmust, amíg meg nem áll." : "Most rosszul válassz. Tedd le úgy a három középpontot, hogy az algoritmus megálljon, de ne a legjobb megoldásnál."}</p>
      <Board box="0 0 600 290" label="Harminc pont és a középpontok" onClick={cs.length < 3 ? (x, y) => setCs([...cs, [x, y]]) : undefined}>
        {a && POINTS.map((p, i) => <line key={i} x1={p[0]} y1={p[1]} x2={cs[a[i]][0]} y2={cs[a[i]][1]} stroke={COLORS[a[i]]} strokeOpacity="0.35" />)}
        {POINTS.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="5" fill={a ? COLORS[a[i]] : "var(--c-muted)"} />)}
        {cs.map((c, i) => <path key={i} d={`M${c[0] - 9} ${c[1] - 9}l18 18m0 -18l-18 18`} stroke={COLORS[i]} strokeWidth="5" strokeLinecap="round" />)}
      </Board>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-main" disabled={cs.length < 3 || end} onClick={step}>{cs.length < 3 ? `Még ${3 - cs.length} középpont kell` : !a ? "Pontok hozzárendelése" : end ? "Megállt" : "Középpontok mozgatása"}</button>
        {cs.length < 3 && <button type="button" className="btn" onClick={() => setCs([...POINTS].sort(() => Math.random() - 0.5).slice(0, 3))}>Véletlen kezdés</button>}
        <button type="button" className="btn" disabled={!cs.length} onClick={reset}><RotateCcw size={17} /> Újra</button>
      </div>
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <Stat label="Költség (J)" value={now === undefined ? "–" : hu(now, 1)} />
        <Stat label="Előző lépésben" value={log.length < 2 ? "–" : hu(log[log.length - 2], 1)} />
        <Stat label="Lépések" value={Math.max(0, log.length)} />
      </dl>
      {end && (
        <Verdict ok={win}>
          <p>{optimal ? `Ez a legjobb elérhető felosztás, J = ${hu(now, 1)}.` : `Megállt J = ${hu(now, 1)} értéknél, pedig a legjobb ${hu(top, 1)}. Ez lokális optimum: innen már egyik lépés sem javít.`}</p>
          {win && task === "best" && <p>J egyik lépésnél sem nőtt. Ezért áll meg mindig az algoritmus. Most nézd meg, mi történik rossz kezdéssel.</p>}
          {win && task === "stuck" && <p>Az algoritmus sosem lép visszafelé, ezért a kezdés dönt. Emiatt futtatjuk többször, véletlen kezdéssel, és a legkisebb J-t tartjuk meg. A K-means++ eleve egymástól távoli kezdőpontokat választ.</p>}
          {!win && <p>{task === "best" ? "Próbáld újra: minden csomóba egy középpont kerüljön." : "Próbáld úgy, hogy két középpont ugyanabba a csomóba essen."}</p>}
        </Verdict>
      )}
    </div>
  );
}
