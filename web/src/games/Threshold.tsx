import { useState } from "react";
import { recordGame } from "../lib/state";
import { Abbr } from "../ui";
import { Board, hu, Slider, Stat, Tasks, Verdict } from "./kit";

const SICK = [0.95, 0.91, 0.88, 0.83, 0.79, 0.72, 0.66, 0.58, 0.47, 0.31];
const WELL = [0.76, 0.74, 0.69, 0.62, 0.55, 0.52, 0.49, 0.44, 0.41, 0.38, 0.35, 0.33, 0.29, 0.27, 0.25, 0.23, 0.21, 0.19, 0.17, 0.16, 0.14, 0.13, 0.11, 0.1, 0.09, 0.08, 0.06, 0.05, 0.04, 0.03];
const count = (t: number) => {
  const tp = SICK.filter((s) => s >= t).length;
  const fp = WELL.filter((s) => s >= t).length;
  return { tp, fp, fn: SICK.length - tp, tn: WELL.length - fp, p: tp + fp ? tp / (tp + fp) : 1, r: tp / SICK.length };
};
type Count = ReturnType<typeof count>;
type Task = "screen" | "costly";
const GRID = Array.from({ length: 101 }, (_, i) => count(i / 100));
const RULE: Record<Task, { ok: (c: Count) => boolean; better: (a: Count, b: Count) => number; text: string }> = {
  screen: { ok: (c) => c.fn <= 1, better: (a, b) => a.fp - b.fp, text: "Szűrővizsgálat. Tíz betegből legfeljebb egy maradhat ki. Ezen belül legyen a lehető legkevesebb téves riasztás." },
  costly: { ok: (c) => c.tp > 0 && c.p >= 0.9, better: (a, b) => b.tp - a.tp, text: "Drága, kellemetlen beavatkozás. A riasztások legalább 90%-a legyen jogos. Ezen belül találd meg a lehető legtöbb beteget." },
};
const best = (t: Task) => GRID.filter(RULE[t].ok).sort(RULE[t].better)[0];

export function Threshold() {
  const [task, setTask] = useState<Task>("screen");
  const [t, setT] = useState(0.5);
  const [checked, setChecked] = useState(false);
  const [done, setDone] = useState<Set<string>>(new Set());
  const c = count(t);
  const rule = RULE[task];
  const top = best(task);
  const win = rule.ok(c) && rule.better(c, top) === 0;
  const x = (v: number) => 20 + v * 560;
  const f1 = c.p + c.r ? (2 * c.p * c.r) / (c.p + c.r) : 0;

  const check = () => {
    setChecked(true);
    if (!win || done.has(task)) return;
    const n = new Set(done).add(task);
    setDone(n);
    recordGame("kuszob", n.size, 2);
  };
  return (
    <div className="grid gap-6">
      <Tasks value={task} done={done} onChange={(v) => { setTask(v); setChecked(false); }} tasks={[{ id: "screen", label: "Szűrés" }, { id: "costly", label: "Beavatkozás" }]} />
      <p className="max-w-[68ch] text-lg">{rule.text}</p>
      <Board box="0 0 600 190" label={`Negyven ember kockázati pontszáma, a küszöb ${hu(t)}`}>
        <rect x={x(t)} y="0" width={600 - x(t)} height="190" fill="var(--c-tint)" />
        <text x="20" y="28" fontSize="14" fill="var(--c-muted)">Beteg</text>
        <text x="20" y="104" fontSize="14" fill="var(--c-muted)">Egészséges</text>
        {SICK.map((v, i) => <circle key={i} cx={x(v)} cy="52" r="7" fill={v >= t ? "var(--c-green)" : "none"} stroke={v >= t ? "var(--c-green)" : "var(--c-red)"} strokeWidth="2.5" />)}
        {WELL.map((v, i) => <circle key={i} cx={x(v)} cy={126 + (i % 3) * 16} r="6" fill={v >= t ? "var(--c-red)" : "none"} stroke={v >= t ? "var(--c-red)" : "var(--c-muted)"} strokeWidth="1.5" />)}
        <line x1={x(t)} x2={x(t)} y1="0" y2="190" stroke="var(--c-ink)" strokeWidth="2" />
      </Board>
      <p className="text-sm text-muted">Tele zöld: megtalált beteg. Üres piros: kihagyott beteg. Tele piros: téves riasztás. A vonaltól jobbra riasztunk.</p>
      <Slider label="Küszöb" value={t} min={0} max={1} step={0.01} show={hu(t)} onChange={(v) => { setT(v); setChecked(false); }} />
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label={<>Kihagyott beteg (<Abbr t="FN" at="E4.4" />)</>} value={c.fn} />
        <Stat label={<>Téves riasztás (<Abbr t="FP" at="E4.4" />)</>} value={c.fp} />
        <Stat label="Precizitás" value={c.tp + c.fp ? hu(c.p) : "nincs"} />
        <Stat label="Felidézés" value={hu(c.r)} />
      </dl>
      <button type="button" className="btn btn-main w-fit" onClick={check}>Ellenőrzés</button>
      {checked && (win ? (
        <Verdict ok>
          <p>Ennél jobb küszöb nincs. {task === "screen" ? `Az ára ${c.fp} téves riasztás: ezeket egy második vizsgálat tisztázza.` : `Az ára ${c.fn} kihagyott beteg.`}</p>
          <p>Itt az F1 értéke {hu(f1)}. {done.size === 2 ? "A modell végig ugyanaz volt. A küszöböt az dönti el, melyik hiba kerül többe, nem az F1." : "Most nézd meg a másik feladatot ugyanezzel a modellel."}</p>
        </Verdict>
      ) : (
        <Verdict ok={false}><p>{!rule.ok(c) ? (task === "screen" ? `Most ${c.fn} beteg marad ki, ez több a megengedettnél.` : c.tp ? `A riasztások ${hu(c.p * 100, 0)}%-a jogos, 90% kellene.` : "Ennél a küszöbnél senkit nem találsz meg.") : task === "screen" ? "A feltétel teljesül, de kevesebb téves riasztással is lehet." : "A feltétel teljesül, de több beteget is meg lehet találni."}</p></Verdict>
      ))}
    </div>
  );
}
