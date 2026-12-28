import { useState } from "react";
import { recordGame } from "../lib/state";
import { Board, hu, Slider, Tasks, Verdict } from "./kit";

type Task = "mild" | "long" | "scaled";
const VALLEY: Record<Task, { k: number; label: string; text: string }> = {
  mild: { k: 4, label: "Enyhe völgy", text: "A völgy négyszer meredekebb az egyik irányban, mint a másikban. Válassz lépéshosszt, és indítsd el." },
  long: { k: 25, label: "Elnyújtott völgy", text: "Itt az egyik irány huszonötször meredekebb. Ilyen, amikor az egyik jellemző ezres, a másik tizedes nagyságú." },
  scaled: { k: 1, label: "Normálás után", text: "Ugyanaz a feladat, de a jellemzőket előbb azonos skálára hoztuk. A szintvonalak körök lettek." },
};
const MAX = 200;
const START: [number, number] = [-4.2, 1.6];

// f(x, y) = (x² + k·y²) / 2, tehát a gradiens (x, k·y)
function run(k: number, a: number) {
  const path: [number, number][] = [START];
  while (path.length <= MAX) {
    const [x, y] = path[path.length - 1];
    if (Math.hypot(x, y) < 0.1 || Math.hypot(x, y) > 1e4) break;
    path.push([x - a * x, y - a * k * y]);
  }
  const [x, y] = path[path.length - 1];
  return { path, steps: path.length - 1, hit: Math.hypot(x, y) < 0.1, blown: Math.hypot(x, y) > 1e4 || a * k >= 2 };
}
const best = (k: number) => Math.min(...Array.from({ length: 150 }, (_, i) => run(k, (i + 1) / 100)).filter((r) => r.hit).map((r) => r.steps));

export function Climb() {
  const [task, setTask] = useState<Task>("mild");
  const [a, setA] = useState(0.1);
  const [shot, setShot] = useState<{ a: number } & ReturnType<typeof run>>();
  const [done, setDone] = useState<Set<string>>(new Set());
  const { k, text } = VALLEY[task];
  const top = best(k);
  const win = !!shot?.hit && shot.steps <= top * 1.25 + 1;

  const start = () => {
    const r = run(k, a);
    setShot({ a, ...r });
    if (r.hit && r.steps <= top * 1.25 + 1 && !done.has(task)) {
      const n = new Set(done).add(task);
      setDone(n);
      recordGame("lepeshossz", n.size, 3);
    }
  };
  const px = (p: [number, number]) => `${300 + p[0] * 62},${140 - p[1] * 62}`;
  const zigzag = shot && shot.a * k > 1;

  return (
    <div className="grid gap-6">
      <Tasks value={task} done={done} onChange={(v) => { setTask(v); setShot(undefined); }} tasks={(Object.keys(VALLEY) as Task[]).map((id) => ({ id, label: VALLEY[id].label }))} />
      <p className="max-w-[68ch] text-lg">{text}</p>
      <Board box="0 0 600 280" label="A költségfüggvény szintvonalai felülnézetben és a gradiens módszer útja">
        {[0.15, 0.7, 2, 4.5, 8.5, 14, 22, 34].map((c) => <ellipse key={c} cx="300" cy="140" rx={62 * Math.sqrt(2 * c)} ry={62 * Math.sqrt((2 * c) / k)} fill="none" stroke="var(--c-line)" strokeWidth="1.5" />)}
        <circle cx="300" cy="140" r="6" fill="var(--c-marker)" stroke="var(--c-ink)" strokeWidth="1.5" />
        {shot && <polyline points={shot.path.slice(0, 80).map(px).join(" ")} fill="none" stroke="var(--c-accent)" strokeWidth="2" />}
        {shot?.path.slice(0, 80).map((p, i) => <circle key={i} cx={px(p).split(",")[0]} cy={px(p).split(",")[1]} r="3" fill="var(--c-accent)" />)}
        <circle cx={px(START).split(",")[0]} cy={px(START).split(",")[1]} r="6" fill="var(--c-ink)" />
      </Board>
      <p className="text-sm text-muted">Fekete pont: indulás. Sárga pont: a minimum. Akkor értél célba, ha a távolság 0,1 alá csökken.</p>
      <Slider label="Lépéshossz (α)" value={a} min={0.01} max={1.5} step={0.01} show={hu(a)} onChange={setA} />
      <button type="button" className="btn btn-main w-fit" onClick={start}>Indítás</button>
      {shot && (
        <Verdict ok={win}>
          {shot.blown ? (
            <p>α = {hu(shot.a)}: a módszer <b>elszáll</b>. A meredek irányban minden lépés messzebb visz, mint ahonnan indult. Ennél a völgynél a határ α = {hu(2 / k)}.</p>
          ) : !shot.hit ? (
            <p>α = {hu(shot.a)}: {MAX} lépés alatt sem ért célba. {zigzag ? "Ide-oda pattog a két fal között." : "Túl aprókat lép."}</p>
          ) : (
            <p>α = {hu(shot.a)}: <b>{shot.steps} lépés</b>, a legjobb {top}. {win ? "" : zigzag ? "Cikcakkol a völgy falai között, próbálj kisebbet." : "Biztonságos, de lassú, próbálj nagyobbat."}</p>
          )}
          {win && task === "mild" && <p>A túl kicsi lépés lassú, a túl nagy cikcakkol, a még nagyobb elszáll. A jó érték a kettő között van.</p>}
          {win && task === "long" && <p>Itt a legjobb lépéshossz is lassú: a meredek irány nem enged nagyobbat, a lapos irány pedig nagyobbat kérne. Ezt hívják rossz kondicionáltságnak.</p>}
          {win && task === "scaled" && <p>Kör alakú szintvonalaknál a negatív gradiens egyenesen a minimumra mutat. Ezért normáljuk a leírókat a gradiens módszer előtt.</p>}
        </Verdict>
      )}
    </div>
  );
}
