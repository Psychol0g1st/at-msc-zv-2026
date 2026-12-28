import { useMemo, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { recordGame } from "../lib/state";
import { hu, Stat, Tasks, Verdict } from "./kit";

const PARTS = [
  { name: "Terheléselosztó", a: 0.9995, price: 20, max: 2 },
  { name: "Webszerver", a: 0.99, price: 10, max: 4 },
  { name: "Alkalmazásszerver", a: 0.99, price: 15, max: 4 },
  { name: "Adatbázis", a: 0.995, price: 40, max: 3 },
];
type Task = "three" | "four";
const TARGET: Record<Task, number> = { three: 0.999, four: 0.9999 };
const MONTH = 730 * 60; // egy átlagos hónap percben

const layer = (i: number, n: number) => 1 - (1 - PARTS[i].a) ** n;
const whole = (ns: number[]) => ns.reduce((p, n, i) => p * layer(i, n), 1);
const price = (ns: number[]) => ns.reduce((s, n, i) => s + n * PARTS[i].price, 0);
const plans = PARTS.reduce<number[][]>((acc, p) => acc.flatMap((x) => Array.from({ length: p.max }, (_, i) => [...x, i + 1])), [[]]);
const pct = (a: number) => `${hu(Math.floor(a * 1e6) / 1e4, 3)}%`;

export function Uptime() {
  const [task, setTask] = useState<Task>("three");
  const [ns, setNs] = useState([1, 1, 1, 1]);
  const [checked, setChecked] = useState(false);
  const [done, setDone] = useState<Set<string>>(new Set());
  const target = TARGET[task];
  const cheapest = useMemo(() => Math.min(...plans.filter((p) => whole(p) >= target).map(price)), [target]);
  const a = whole(ns);
  const meets = a >= target;
  const win = meets && price(ns) === cheapest;
  const weakest = ns.map((n, i) => ({ i, a: layer(i, n) })).sort((x, y) => x.a - y.a)[0];
  const set = (i: number, d: number) => { setNs(ns.map((n, j) => (j === i ? n + d : n))); setChecked(false); };
  const check = () => {
    setChecked(true);
    if (!win || done.has(task)) return;
    const n = new Set(done).add(task);
    setDone(n);
    recordGame("rendelkezesre-allas", n.size, 2);
  };
  return (
    <div className="grid gap-6">
      <Tasks value={task} done={done} onChange={(v) => { setTask(v); setChecked(false); }} tasks={[{ id: "three", label: "Három kilences" }, { id: "four", label: "Négy kilences" }]} />
      <p className="max-w-[68ch] text-lg">Egy webáruház {task === "three" ? "99,9" : "99,99"}%-os rendelkezésre állást vállalt, ami havonta legfeljebb {hu(MONTH * (1 - target), 1)} perc kiesés. Minden kérés mind a négy rétegen átmegy. Add meg, melyikből hány példány fusson, a lehető legolcsóbban.</p>
      <ul className="max-w-2xl border-t border-line">
        {PARTS.map((p, i) => (
          <li key={p.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-line py-3">
            <span className="min-w-0"><span className="block font-semibold">{p.name}</span><span className="block text-sm text-muted">egy példány {hu(p.a * 100, 2)}%, ára {p.price}. A réteg együtt: {pct(layer(i, ns[i]))}</span></span>
            <span className="flex items-center gap-2">
              <button type="button" className="btn w-10 px-0" aria-label={`${p.name}: kevesebb`} disabled={ns[i] === 1} onClick={() => set(i, -1)}><Minus size={16} /></button>
              <span className="w-6 text-center font-serif text-lg font-semibold tabular-nums">{ns[i]}</span>
              <button type="button" className="btn w-10 px-0" aria-label={`${p.name}: több`} disabled={ns[i] === p.max} onClick={() => set(i, 1)}><Plus size={16} /></button>
            </span>
          </li>
        ))}
      </ul>
      <dl className="grid max-w-2xl grid-cols-2 gap-4 sm:grid-cols-3">
        <Stat label="A teljes rendszer" value={pct(a)} tone={meets ? "green" : undefined} />
        <Stat label="Várható kiesés havonta" value={`${hu(MONTH * (1 - a), 1)} perc`} />
        <Stat label="Költség" value={price(ns)} />
      </dl>
      <button type="button" className="btn btn-main w-fit" onClick={check}>Ellenőrzés</button>
      {checked && (
        <Verdict ok={win}>
          {win ? (
            <>
              <p>Ez a legolcsóbb terv, amely tartja a vállalást.</p>
              <p>{task === "three" ? "Sorba kötött rétegeknél a rendelkezésre állások szorzódnak, ezért a lánc rosszabb a leggyengébb tagjánál is. Két párhuzamos példánynál viszont a hibaarányok szorzódnak: 1%-ból 0,01% lesz." : "Egy kilencessel több itt nagyjából harmadával drágább, és már az egyetlen terheléselosztó sem fér bele. Egyetlen hibapont mellett a többi réteg hiába erős."}</p>
            </>
          ) : meets ? (
            <p>A vállalást tartja, de olcsóbban is lehet: a te terved {price(ns)}, a legolcsóbb {cheapest}. Hol van fölösleges tartalék?</p>
          ) : (
            <p>Ez {hu(MONTH * (1 - a), 1)} perc kiesés havonta, túl sok. A leggyengébb réteg most ez: {PARTS[weakest.i].name.toLowerCase()} ({pct(weakest.a)}).</p>
          )}
          <p className="text-sm text-muted">A számítás feltételezi, hogy a példányok egymástól függetlenül hibáznak. A valóságban egy közös hiba, például egy rossz frissítés, mindet egyszerre viheti el.</p>
        </Verdict>
      )}
    </div>
  );
}
