import { useMemo, useState } from "react";
import { recordGame } from "../lib/state";
import { Board, hu, seeded, Slider, Stat, Verdict } from "./kit";

const truth = (x: number) => Math.sin(2.6 * x) + 0.35 * x;
const rnd = seeded(175);
const noise = () => (rnd() + rnd() + rnd() - 1.5) * 0.5;
const sample = (n: number, shift: number) => Array.from({ length: n }, (_, i) => { const x = -1 + (2 * (i + shift)) / n; return [x, truth(x) + noise()] as [number, number]; });
const TRAIN = sample(10, 0.5);
const VALID = sample(14, 0.3);
const LAMBDAS = [0, 1e-5, 1e-4, 1e-3, 1e-2, 1e-1, 1, 10];

/** Regularizált legkisebb négyzetek; a konstans tagot nem büntetjük. */
function solve(deg: number, lambda: number) {
  const n = deg + 1;
  const M = Array.from({ length: n }, (_, i) => Array.from({ length: n + 1 }, (_, j) => (j < n ? TRAIN.reduce((s, [x]) => s + x ** (i + j), 0) + (i === j && i ? lambda : 0) : TRAIN.reduce((s, [x, y]) => s + y * x ** i, 0))));
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
    [M[i], M[p]] = [M[p], M[i]];
    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const f = M[r][i] / M[i][i];
      for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c];
    }
  }
  const w = M.map((r, i) => r[n] / r[i]);
  return (x: number) => w.reduce((s, c, i) => s + c * x ** i, 0);
}
const rmse = (f: (x: number) => number, d: [number, number][]) => Math.sqrt(d.reduce((s, [x, y]) => s + (f(x) - y) ** 2, 0) / d.length);

export function Fit() {
  const [deg, setDeg] = useState(9);
  const [li, setLi] = useState(0);
  const [checked, setChecked] = useState(false);
  const f = useMemo(() => solve(deg, LAMBDAS[li]), [deg, li]);
  const train = rmse(f, TRAIN), valid = rmse(f, VALID);
  const top = useMemo(() => Math.min(...LAMBDAS.flatMap((l) => Array.from({ length: 9 }, (_, i) => rmse(solve(i + 1, l), VALID)))), []);
  const win = valid <= top * 1.1;
  const under = train > 0.28;
  const X = (x: number) => 300 + x * 270, Y = (y: number) => 150 - y * 78;
  const curve = Array.from({ length: 161 }, (_, i) => -1 + i / 80).map((x) => `${X(x).toFixed(1)},${Math.max(-60, Math.min(360, Y(f(x)))).toFixed(1)}`).join(" ");
  const change = () => setChecked(false);
  return (
    <div className="grid gap-6">
      <p className="max-w-[68ch] text-lg">A modell csak a tele pontokból tanul. Állítsd be úgy, hogy az üres pontokat is jól eltalálja, amelyeket nem látott.</p>
      <Board box="0 0 600 300" label={`${deg}-ed fokú polinom illesztése`}>
        <polyline points={curve} fill="none" stroke="var(--c-accent)" strokeWidth="2.5" />
        {VALID.map(([x, y], i) => <circle key={i} cx={X(x)} cy={Y(y)} r="5" fill="none" stroke="var(--c-amber)" strokeWidth="2" />)}
        {TRAIN.map(([x, y], i) => <circle key={i} cx={X(x)} cy={Y(y)} r="5.5" fill="var(--c-ink)" />)}
      </Board>
      <div className="grid gap-5 sm:grid-cols-2">
        <Slider label="Polinom fokszáma" value={deg} min={1} max={9} step={1} show={String(deg)} onChange={(v) => { setDeg(v); change(); }} />
        <Slider label="Regularizáció (λ)" value={li} min={0} max={LAMBDAS.length - 1} step={1} show={LAMBDAS[li].toLocaleString("hu-HU", { maximumFractionDigits: 5 })} onChange={(v) => { setLi(v); change(); }} />
      </div>
      <dl className="grid grid-cols-2 gap-4">
        <Stat label="Hiba a tanító pontokon" value={hu(train)} />
        <Stat label="Hiba az új pontokon" value={hu(valid)} />
      </dl>
      <button type="button" className="btn btn-main w-fit" onClick={() => { setChecked(true); recordGame("tultanulas", win ? 1 : 0, 1); }}>Ellenőrzés</button>
      {checked && (
        <Verdict ok={win}>
          {win ? (
            <>
              <p>Az új pontokon {hu(valid)} a hiba, ennél lényegesen jobb beállítás nincs. {deg >= 7 ? "A magas fokszámot a regularizáció tartja kordában." : "A mérsékelt fokszám önmagában is elég egyszerű modellt ad."}</p>
              <p>Próbáld ki a másik utat is: {deg >= 7 ? "alacsonyabb fokszám, regularizáció nélkül" : "kilencedfok, erősebb regularizációval"}. Mindkettő a modell mozgásterét szűkíti. A beállítást mindig a validációs hiba alapján választjuk, nem a tanító hiba alapján.</p>
            </>
          ) : under ? (
            <p>Mindkét hiba nagy: a modell <b>alultanul</b>, túl merev. Emeld a fokszámot, vagy vedd lejjebb a λ-t.</p>
          ) : (
            <p>A tanító hiba kicsi ({hu(train)}), az új pontokon viszont {hu(valid)}: a modell <b>túltanul</b>, a zajt is követi. Vedd lejjebb a fokszámot, vagy emeld a λ-t.</p>
          )}
        </Verdict>
      )}
    </div>
  );
}
