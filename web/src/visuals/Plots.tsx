import { useId, useState, type ReactNode } from "react";
import { cx } from "../lib/util";

const fmt = (n: number, digits = 2) => new Intl.NumberFormat("hu-HU", { maximumFractionDigits: digits }).format(Math.abs(n) < 1e-10 ? 0 : n);
const W = 360, H = 250;
const L = 41, R = 341, T = 15, B = 204;
type Range = [number, number];
type XY = (x: number) => number;
const linear = ([a, b]: Range, c: number, d: number): XY => (x) => c + (d - c) * (x - a) / (b - a);
const path = (points: [number, number][], x: XY, y: XY) => points.map(([u, v], i) => `${i ? "L" : "M"}${x(u)},${y(v)}`).join(" ");
const curve = (a: number, b: number, f: XY): [number, number][] => Array.from({ length: 121 }, (_, i) => {
  const x = a + (b - a) * i / 120;
  return [x, f(x)];
});

function Plot({ title, desc, xr, yr, xs, ys, xl, yl, children }: {
  title: string; desc: string; xr: Range; yr: Range; xs: number[]; ys: number[]; xl: string; yl: string;
  children: (x: XY, y: XY) => ReactNode;
}) {
  const id = useId();
  const x = linear(xr, L, R), y = linear(yr, B, T);
  return <figure className="min-w-0 rounded-md border border-line bg-surface px-2 pb-1 pt-3 sm:px-3">
    <figcaption className="ml-2 text-sm font-semibold">{title}</figcaption>
    <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto block w-full max-w-[31rem] font-sans" role="img" aria-labelledby={`${id}-title ${id}-desc`}>
      <title id={`${id}-title`}>{title}</title><desc id={`${id}-desc`}>{desc}</desc>
      <defs><clipPath id={`${id}-clip`}><rect x={L} y={T} width={R - L} height={B - T} /></clipPath></defs>
      {ys.map((v) => <g key={v}><path d={`M${L},${y(v)} H${R}`} className="stroke-line" vectorEffect="non-scaling-stroke" /><text x={L - 6} y={y(v) + 4} textAnchor="end" className="fill-muted text-[11px]">{fmt(v)}</text></g>)}
      {xs.map((v) => <g key={v}><path d={`M${x(v)},${T} V${B}`} className="stroke-line" vectorEffect="non-scaling-stroke" /><text x={x(v)} y={B + 15} textAnchor="middle" className="fill-muted text-[11px]">{fmt(v)}</text></g>)}
      <g clipPath={`url(#${id}-clip)`}>{children(x, y)}</g>
      <path d={`M${L},${T} V${B} H${R}`} fill="none" className="stroke-muted" vectorEffect="non-scaling-stroke" />
      <text x={(L + R) / 2} y={B + 34} textAnchor="middle" className="fill-ink text-[12px]">{xl}</text>
      <text x={11} y={(T + B) / 2} transform={`rotate(-90 11 ${(T + B) / 2})`} textAnchor="middle" className="fill-ink text-[12px]">{yl}</text>
    </svg>
  </figure>;
}

function Slider({ name, value, min, max, step = 0.1, change }: {
  name: string; value: number; min: number; max: number; step?: number; change: (v: number) => void;
}) {
  return <label className="grid min-w-0 gap-1 text-sm font-medium">
    <span className="flex justify-between gap-2"><span>{name}</span><span className="font-semibold tabular-nums text-accent">{fmt(value)}</span></span>
    <input type="range" aria-label={name} aria-valuetext={fmt(value)} min={min} max={max} step={step} value={value} onChange={(e) => change(e.currentTarget.valueAsNumber)} className="h-8 w-full min-w-0 accent-accent" />
  </label>;
}

function Legend({ items }: { items: [string, "dot" | "line" | "dash" | "other"][] }) {
  return <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">{items.map(([text, type]) => <li key={text} className="flex items-center gap-1.5"><span aria-hidden className={cx("block shrink-0", type === "dot" ? "size-2 rounded-full bg-ink" : type === "line" ? "w-4 border-t-2 border-accent" : type === "dash" ? "w-4 border-t-2 border-dashed border-muted" : "size-2.5 rounded-full border-2 border-accent")} />{text}</li>)}</ul>;
}

const observations: [number, number][] = [[0, 1], [1, 4], [2, 3], [3, 8]];
const residualMse = (a: number) => observations.reduce((sum, [x, y]) => sum + (y - (a * x + 1)) ** 2, 0) / observations.length;

export function FitAndLoss() {
  const [a, setA] = useState(0.9);
  const min = residualMse(2);
  const loss = residualMse(a);
  return <div className="grid min-w-0 gap-3">
    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
      <Slider name="Meredekség (a)" value={a} min={0} max={4} change={setA} />
      <button className="btn" type="button" onClick={() => setA(2)}>Ugrás a minimumhoz</button>
    </div>
    <div className="grid min-w-0 gap-2 [grid-template-columns:repeat(auto-fit,minmax(min(100%,19rem),1fr))]">
      <Plot title="Adattér: a pontok helye" desc="Négy megfigyelés és az egyenes. A négy szaggatott szakasz egy-egy függőleges hiba." xr={[-0.2, 3.2]} yr={[0, 14]} xs={[0, 1, 2, 3]} ys={[0, 4, 8, 12]} xl="Bemenet (x)" yl="Megfigyelt érték (y)">
        {(x, y) => <>
          <path d={`M${x(0)},${y(1)} L${x(3.2)},${y(3.2 * a + 1)}`} fill="none" className="stroke-accent" strokeWidth="2.5" />
          {observations.map(([u, v]) => <g key={u}><path d={`M${x(u)},${y(v)} V${y(a * u + 1)}`} className="stroke-muted" strokeWidth="1.7" strokeDasharray="4 3" /><circle cx={x(u)} cy={y(v)} r="4" className="fill-ink" /></g>)}
        </>}
      </Plot>
      <Plot title="Paramétertér: az egyenes hibája" desc={`A hiba parabola. A választott meredekség ${fmt(a)}, az átlagos négyzetes hiba ${fmt(loss)}. A minimum 2-nél ${fmt(min)}.`} xr={[0, 4]} yr={[0, 16]} xs={[0, 1, 2, 3, 4]} ys={[0, 4, 8, 12, 16]} xl="Meredekség (a)" yl="Négyzetes átlaghiba">
        {(x, y) => <>
          <path d={path(curve(0, 4, residualMse), x, y)} className="stroke-muted" fill="none" strokeWidth="2" />
          <path d={`M${x(2)},${y(0)} V${y(min)}`} className="stroke-muted" strokeDasharray="3 3" />
          <circle cx={x(2)} cy={y(min)} r="6" className="fill-surface stroke-accent" strokeWidth="2" />
          <circle cx={x(a)} cy={y(loss)} r="4" className="fill-accent" />
        </>}
      </Plot>
    </div>
    <Legend items={[["Mért pont", "dot"], ["Becslés", "line"], ["Maradék", "dash"], ["Minimum", "other"]]} />
    <output className="rounded-md border-l-2 border-accent bg-sunken px-3 py-2 text-sm" data-fit-loss={loss}>
      <strong>Most: ŷ = {fmt(a)} · x + 1, a hiba {fmt(loss)}.</strong> A karika az egyetlen minimum: a = 2, hiba = {fmt(min)}. Az 1-es tengelymetszetet most rögzítettük. Az itt használt négy pontnál szabad tengelymetszettel is az 1 a legjobb.
    </output>
  </div>;
}

// A két előrejelző négy megfigyelésen: x₁=(-1,-1,1,1), z=(-1,1,-1,1), x₂=r*x₁+(1-r)*z.
// A cél y=2*x₁+(1,-1,-1,1)/2. A három irány páronként merőleges.
const x1 = [-1, -1, 1, 1], z = [-1, 1, -1, 1], noise = [0.5, -0.5, -0.5, 0.5];
export const rankLoss = (r: number, a: number, b: number) => (a + r * b - 2) ** 2 + ((1 - r) * b) ** 2 + 0.25;
const levels = [0.1, 0.35, 0.8, 1.6, 3.2, 6.4];
const weightsDomain: Range = [-3, 5];
export function RankValley() {
  const [mix, setMix] = useState(0.3);
  const [a, setA] = useState(1);
  const [b, setB] = useState(1);
  const singular = mix === 1;
  const loss = rankLoss(mix, a, b);
  return <div className="grid min-w-0 gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,19rem),1fr))]">
    <div className="min-w-0">
      <Plot title="Azonos hibájú súlyok" desc={singular ? "A legjobb megoldások a w₁ + w₂ = 2 egyenes mentén vannak. A környező párhuzamos vonalak a nagyobb, állandó hibákat jelölik." : "Előrejelzőink függetlenek lineáris értelemben. A szintvonalak egyetlen pont, a (2, 0) köré záródnak."} xr={weightsDomain} yr={weightsDomain} xs={[-2, 0, 2, 4]} ys={[-2, 0, 2, 4]} xl="Első súly (w₁)" yl="Második súly (w₂)">
        {(x, y) => <>
          {singular ? levels.flatMap((e) => [-1, 1].map((s) => <path key={`${e}/${s}`} d={path([[2 + s * Math.sqrt(e) - weightsDomain[0], weightsDomain[0]], [2 + s * Math.sqrt(e) - weightsDomain[1], weightsDomain[1]]], x, y)} className="stroke-muted" opacity="0.5" fill="none" />)) : levels.map((e) => <path key={e} d={`${path(curve(0, 2 * Math.PI, (t) => Math.sqrt(e) * Math.sin(t) / (1 - mix)).map(([t, v]) => [2 + Math.sqrt(e) * Math.cos(t) - mix * v, v]), x, y)}Z`} className="stroke-muted" opacity="0.62" fill="none" />)}
          {singular ? <path d={path([[2 - weightsDomain[0], weightsDomain[0]], [2 - weightsDomain[1], weightsDomain[1]]], x, y)} className="stroke-accent" strokeWidth="3" /> : <circle cx={x(2)} cy={y(0)} r="6" className="fill-surface stroke-accent" strokeWidth="2.5" />}
          <circle cx={x(a)} cy={y(b)} r="4.5" className="fill-ink stroke-surface" strokeWidth="1.5" />
        </>}
      </Plot>
      <div className="mt-2"><Legend items={[["Kiválasztott súlyok", "dot"], [singular ? "Minimumvonal" : "Egyetlen minimum", singular ? "line" : "other"]]} /></div>
    </div>
    <div className="grid min-w-0 content-start gap-2">
      <Slider name="Második oszlop: független (0) ↔ azonos (1)" value={mix} change={setMix} min={0} max={1} step={0.05} />
      <div className="grid grid-cols-2 gap-3">
        <Slider name="Első súly (w₁)" value={a} change={setA} min={-2} max={4} />
        <Slider name="Második súly (w₂)" value={b} change={setB} min={-2} max={4} />
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn" onClick={() => { setA(2); setB(0); }}>Súlyok: 2 és 0</button>
        <button type="button" className="btn" onClick={() => { setA(1); setB(1); }}>Súlyok: 1 és 1</button>
      </div>
      <output data-rank={singular ? 1 : 2} data-rank-loss={loss} className="rounded-md border-l-2 border-accent bg-sunken px-3 py-2 text-sm">
        <strong>{singular ? "Rang 1 · végtelen sok minimum." : "Rang 2 · egyetlen minimum."}</strong>{" "}Most a hiba {fmt(loss, 4)}, az elérhető minimum 0,25.
        {singular ? " A két súly összege számít: 2 + 0 és 1 + 1 ugyanazt adja." : " A két súlynak külön hatása van. Egyedül a (2; 0) pár ad minimumot."}
      </output>
      <details className="text-sm">
        <summary className="font-semibold text-accent">A négy megfigyelés</summary>
        <table className="mt-2 w-full table-fixed text-center tabular-nums">
          <thead><tr className="border-b border-line"><th scope="col">x₁</th><th scope="col">x₂</th><th scope="col">y</th><th scope="col">ŷ</th></tr></thead>
          <tbody>{x1.map((v, i) => {
            const u = mix * v + (1 - mix) * z[i];
            return <tr key={i} className="border-b border-line"><td>{v}</td><td>{fmt(u)}</td><td>{fmt(2 * v + noise[i])}</td><td>{fmt(a * v + b * u)}</td></tr>;
          })}</tbody>
        </table>
        <p className="mt-2 text-muted">Az első két oszlop a bemenet. Nincs külön tengelymetszet. Az ábra a négy ponton vett átlagos négyzetes hibát használja.</p>
      </details>
    </div>
  </div>;
}

const A = [[1, 2], [3, 4]], M = [[2, 1], [0, 3]];
const cell = (i: number, j: number) => A[i][0] * M[0][j] + A[i][1] * M[1][j];
export function MatrixProduct() {
  const [which, setWhich] = useState([0, 1]);
  const [r, c] = which;
  return <div className="grid min-w-0 gap-4">
    <div className="flex flex-wrap items-center gap-x-2 gap-y-3 sm:gap-x-5">
      {[["A: sor", A], ["B: oszlop", M], ["AB: cella", null]].map(([label, m], idx) => <div key={String(label)} className="flex items-center gap-x-2 sm:gap-x-5">
        {idx > 0 && <span className="text-muted" aria-hidden>{idx === 1 ? "×" : "="}</span>}
        <table className="border-x border-line tabular-nums">
          <caption className="mb-1 whitespace-nowrap text-left text-xs font-semibold text-muted">{String(label)}</caption>
          <tbody>{[0, 1].map((i) => <tr key={i}>{[0, 1].map((j) => <td key={j} className={cx("min-w-8 text-center sm:min-w-10", (idx === 0 && i === r || idx === 1 && j === c) && "bg-tint font-semibold text-accent")}>
            {m ? (m as number[][])[i][j] : <button type="button" className={cx("size-9 rounded-sm border border-transparent text-center hover:border-accent", i === r && j === c && "border-accent bg-tint font-semibold text-accent")} aria-pressed={i === r && j === c} aria-label={`Eredmény: ${i + 1}. sor, ${j + 1}. oszlop (${cell(i, j)})`} onClick={() => setWhich([i, j])}>{cell(i, j)}</button>}
          </td>)}</tr>)}</tbody>
        </table>
      </div>)}
    </div>
    <output className="rounded-md border-l-2 border-accent bg-sunken px-3 py-2 text-sm" data-matrix-cell={cell(r, c)}><strong>{r + 1}. sor és {c + 1}. oszlop:</strong> {A[r][0]} × {M[0][c]} + {A[r][1]} × {M[1][c]} = {cell(r, c)}. A sor és az oszlop is kételemű; ezért páronként szorozhatók. Mindegyik eredménycellához egy másik sor–oszlop pár tartozik.</output>
  </div>;
}

const cxPoints = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1];
const cyNoise = [-0.2, 0.6, -0.7, 0.3, 0, 0.3, -0.7, 0.6, -0.2];
const scale = Math.sqrt(cxPoints.reduce((a, v) => a + v * v, 0) / cyNoise.reduce((a, v) => a + v * v, 0));
export function Correlation() {
  const [r, setR] = useState(0.65);
  const [bend, setBend] = useState(false);
  const samples = cxPoints.map((x, i) => [x, bend ? 1.6 * x * x - 0.8 : r * x + Math.sqrt(1 - r * r) * cyNoise[i] * scale]);
  return <div className="grid min-w-0 gap-3 md:grid-cols-2">
    <Plot title="Kilenc pont és a korrelációjuk" desc={bend ? "A pontok U-alakot rajzolnak, de a korreláció nulla." : `A kilenc ponthoz tartozó Pearson-korreláció ${fmt(r)}.`} xr={[-1.2, 1.2]} yr={[-1.4, 1.4]} xs={[-1, -0.5, 0, 0.5, 1]} ys={[-1, -0.5, 0, 0.5, 1]} xl="Első jellemző (x)" yl="Második jellemző (y)">
      {(x, y) => samples.map(([u, v]) => <circle key={u} cx={x(u)} cy={y(v)} r="5" className="fill-accent" />)}
    </Plot>
    <div className="grid min-w-0 content-start gap-3">
      <label className="flex items-center gap-2 text-sm"><input className="size-4 accent-accent" type="checkbox" checked={bend} onChange={(e) => setBend(e.currentTarget.checked)} />Mutasd az U alakú kapcsolatot</label>
      {!bend && <Slider name="Pearson-korreláció" min={-1} max={1} step={0.05} value={r} change={setR} />}
      <output data-correlation={bend ? 0 : r} className="border-l-2 border-accent bg-sunken px-3 py-2 text-sm">
        <strong>Korreláció: {bend ? "0" : fmt(r)}.</strong>{" "}{bend ? "Az x egyértelműen meghatározza az y-t, még sincs lineáris együttmozgás: balról jobbra előbb csökken, majd nő." : "Figyeld, hogy −1-nél a pontok csökkenő, +1-nél növekvő egyenesre kerülnek. A mutató az egyenes irányú együttmozgást méri."}
      </output>
    </div>
  </div>;
}

const density = (x: number) => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
function outside(k: number) {
  const n = 400, step = (8 - k) / n;
  return 200 * Array.from({ length: n }, (_, i) => density(k + (i + 0.5) * step) * step).reduce((a, b) => a + b, 0);
}
export function NormalTails() {
  const [k, setK] = useState(2);
  const percent = outside(k);
  return <div className="grid min-w-0 gap-3 md:grid-cols-2">
    <Plot title="Hány adatpont esik a szélekre?" desc={`A normális eloszlás két szélén a ${fmt(k)} szórásnál távolabbi pontok aránya körülbelül ${fmt(percent)} százalék.`} xr={[-4, 4]} yr={[0, 0.45]} xs={[-4, -2, 0, 2, 4]} ys={[0, 0.1, 0.2, 0.3, 0.4]} xl="Távolság az átlagtól (szórásban)" yl="Sűrűség">
      {(x, y) => <>
        {[[-4, -k], [k, 4]].map(([a, b]) => <path key={a} d={`${path([[a, 0], ...curve(a, b, density), [b, 0]], x, y)}Z`} className="fill-accent" opacity="0.24" />)}
        <path d={path(curve(-4, 4, density), x, y)} className="stroke-ink" fill="none" strokeWidth="2" />
        {[-k, k].map((v) => <path key={v} d={`M${x(v)},${y(0)} V${y(density(v))}`} className="stroke-accent" strokeWidth="2" strokeDasharray="4 3" />)}
      </>}
    </Plot>
    <div className="grid min-w-0 content-start gap-3">
      <Slider name="Küszöb (szórás)" min={0.5} max={3.5} value={k} change={setK} />
      <output data-tail={percent} className="border-l-2 border-accent bg-sunken px-3 py-2 text-sm"><strong>A két szélen együtt kb. {fmt(percent)}% van.</strong> A színezett terület adja az arányt, nem a görbe magassága. Ez normális eloszlást feltételez; egy ritka pont még nem feltétlenül hibás adat.</output>
    </div>
  </div>;
}

export function Sigmoid() {
  const [z, setZ] = useState(0.7);
  const [threshold, setThreshold] = useState(0.5);
  const p = (v: number) => 1 / (1 + Math.exp(-v));
  const probability = p(z);
  const crossing = Math.log(threshold / (1 - threshold));
  return <div className="grid min-w-0 gap-3 md:grid-cols-2">
    <Plot title="A pontszámtól a valószínűségig" desc={`A logisztikus görbén a ${fmt(z)} pontszámhoz ${fmt(100 * probability)} százalék tartozik.`} xr={[-6, 6]} yr={[0, 1]} xs={[-6, -3, 0, 3, 6]} ys={[0, 0.25, 0.5, 0.75, 1]} xl="Lineáris pontszám (z)" yl="Becsült valószínűség">
      {(x, y) => <>
        <path d={path(curve(-6, 6, p), x, y)} className="stroke-accent" fill="none" strokeWidth="2.5" />
        <path d={`M${x(-6)},${y(threshold)} H${x(crossing)} V${y(0)}`} className="stroke-muted" strokeDasharray="4 3" fill="none" strokeWidth="2" />
        <circle cx={x(z)} cy={y(probability)} r="5" className="fill-ink stroke-surface" strokeWidth="1.5" />
      </>}
    </Plot>
    <div className="grid min-w-0 content-start gap-3">
      <Slider name="Pontszám (z)" min={-5} max={5} value={z} change={setZ} />
      <Slider name="Döntési küszöb" min={0.05} max={0.95} step={0.05} value={threshold} change={setThreshold} />
      <output data-sigmoid={probability} data-positive={probability >= threshold} className="border-l-2 border-accent bg-sunken px-3 py-2 text-sm"><strong>Becsült esély: {fmt(100 * probability)}%. Döntés: {probability >= threshold ? "pozitív" : "negatív"}.</strong> A küszöb áthelyezése a döntést változtathatja meg; a görbe és a pont becsült esélye ugyanaz marad.</output>
    </div>
  </div>;
}

const marginPoints: [number, number, -1 | 1][] = [[-2.8, 0.7, -1], [-1.9, -0.75, -1], [-1, -0.05, -1], [1, 0.35, 1], [2, -0.55, 1], [2.8, 0.65, 1]];
export function Margin() {
  const [d, setD] = useState(0);
  const xs = marginPoints.map(([x, y, tag]) => ({ x, y, tag, signed: tag * (x - d) }));
  const hinge = xs.reduce((sum, p) => sum + Math.max(0, 1 - p.signed), 0);
  return <div className="grid min-w-0 gap-3 md:grid-cols-2">
    <Plot title="Határ és margó a két osztály között" desc={`A döntési határ x = ${fmt(d)}. ${xs.filter((p) => p.signed < 1).length} pont sérti a margót.`} xr={[-4, 4]} yr={[-1.2, 1.2]} xs={[-4, -2, 0, 2, 4]} ys={[-1, 0, 1]} xl="Első koordináta" yl="Második koordináta">
      {(x, y) => <>
        <rect x={x(d - 1)} y={y(1.2)} width={x(d + 1) - x(d - 1)} height={y(-1.2) - y(1.2)} className="fill-accent" opacity="0.13" />
        {[-1, 0, 1].map((x0) => <path key={x0} d={`M${x(d + x0)},${y(1.2)} V${y(-1.2)}`} className={x0 ? "stroke-muted" : "stroke-accent"} strokeWidth="2" strokeDasharray={x0 ? "4 4" : undefined} />)}
        {xs.map((p) => <g key={p.x}>
          {p.signed < 1 && <circle cx={x(p.x)} cy={y(p.y)} r="8" className="fill-none stroke-accent" strokeWidth="2" />}
          {p.tag < 0 ? <rect x={x(p.x) - 4.5} y={y(p.y) - 4.5} width="9" height="9" className="fill-ink" /> : <circle cx={x(p.x)} cy={y(p.y)} r="5" className="fill-ink" />}
        </g>)}
      </>}
    </Plot>
    <div className="grid min-w-0 content-start gap-3">
      <Slider name="A döntési határ helye" min={-2} max={2} value={d} change={setD} />
      <p className="text-sm text-muted">A négyzet és a kör a két osztály. A kiemelt gyűrű azt jelzi, hogy egy pont megsértette a margót.</p>
      <output data-hinge={hinge} className="border-l-2 border-accent bg-sunken px-3 py-2 text-sm"><strong>Margósértők: {xs.filter((p) => p.signed < 1).length}. Hinge-veszteség összege: {fmt(hinge)}.</strong> Szélességet és irányt most nem változtatunk. A jól besorolt pont is sértheti a margót, ha túl közel kerül a határhoz.</output>
    </div>
  </div>;
}

export function Baseline() {
  const [cut, setCut] = useState(false);
  const yr: Range = cut ? [85, 100] : [0, 100];
  return <div className="grid min-w-0 gap-3 md:grid-cols-2">
    <Plot title="Két oszlop, ugyanaz a két adat" desc={`Az értékek 90 és 100. A függőleges tengely ${yr[0]}-nál kezdődik.`} xr={[0, 3]} yr={yr} xs={[]} ys={cut ? [85, 90, 95, 100] : [0, 25, 50, 75, 100]} xl="A és B csoport" yl="Darab">
      {(x, y) => [90, 100].map((v, i) => <g key={v}><rect x={x(i + 0.7)} y={y(v)} width={x(0.6) - x(0)} height={y(yr[0]) - y(v)} className={i ? "fill-accent" : "fill-muted"} /><text x={x(i + 1)} y={y(v) + 14} textAnchor="middle" className={i ? "fill-accent-ink text-xs" : "fill-bg text-xs"}>{i ? "B: 100" : "A: 90"}</text></g>)}
    </Plot>
    <div className="grid min-w-0 content-start gap-3">
      <label className="flex items-center gap-2 text-sm"><input className="size-4 accent-accent" type="checkbox" checked={cut} onChange={(e) => setCut(e.currentTarget.checked)} />Induljon 85-től a tengely</label>
      <p className="border-l-2 border-accent bg-sunken px-3 py-2 text-sm"><strong>A különbség mindkét képen 10.</strong> {cut ? "A vágás után az oszlopok látszó hossza 5 és 15. Ettől a B háromszor nagynak tűnik, pedig 100 csak körülbelül 1,11-szerese 90-nek." : "Nulláról indulva az oszlopok hossza helyesen hasonlítható össze. Ha a 10-es különbség a lényeg, jelöld közvetlenül, vagy válassz más ábrát."}</p>
    </div>
  </div>;
}
