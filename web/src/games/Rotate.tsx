import { useMemo, useState } from "react";
import { Shuffle } from "lucide-react";
import { recordGame } from "../lib/state";
import { Board, hu, seeded, Slider, Verdict } from "./kit";

function cloud(seed: number) {
  const r = seeded(seed);
  const gauss = () => r() + r() + r() + r() - 2;
  const angle = (15 + r() * 150) * (Math.PI / 180);
  const pts = Array.from({ length: 28 }, () => {
    const u = gauss() * 125, v = gauss() * 42;
    return [u * Math.cos(angle) - v * Math.sin(angle), u * Math.sin(angle) + v * Math.cos(angle)];
  });
  const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length, my = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  return pts.map((p) => [p[0] - mx, p[1] - my] as [number, number]);
}

export function Rotate() {
  const [seed, setSeed] = useState(3);
  const [deg, setDeg] = useState(0);
  const [shown, setShown] = useState(false);
  const pts = useMemo(() => cloud(seed), [seed]);
  const { sxx, syy, sxy } = useMemo(() => {
    const m = (f: (p: [number, number]) => number) => pts.reduce((s, p) => s + f(p), 0) / (pts.length - 1);
    return { sxx: m((p) => p[0] ** 2), syy: m((p) => p[1] ** 2), sxy: m((p) => p[0] * p[1]) };
  }, [pts]);
  const total = sxx + syy;
  const top = (total + Math.sqrt((sxx - syy) ** 2 + 4 * sxy ** 2)) / 2;
  const trueDeg = ((0.5 * Math.atan2(2 * sxy, sxx - syy) * 180) / Math.PI + 180) % 180;
  const t = (deg * Math.PI) / 180;
  const c = Math.cos(t), s = Math.sin(t);
  const kept = c * c * sxx + s * s * syy + 2 * c * s * sxy;
  const off = Math.min(Math.abs(deg - trueDeg), 180 - Math.abs(deg - trueDeg));
  const win = kept >= 0.99 * top;
  const at = (x: number, y: number) => ({ x: 300 + x, y: 150 - y });
  const line = (d: number, len: number) => {
    const r = (d * Math.PI) / 180;
    const a = at(-Math.cos(r) * len, -Math.sin(r) * len), b = at(Math.cos(r) * len, Math.sin(r) * len);
    return { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
  };
  return (
    <div className="grid gap-6">
      <p className="max-w-[68ch] text-lg">Egyetlen tengelyre akarod vetíteni a pontokat úgy, hogy a lehető legtöbb szórás maradjon meg. Forgasd be szemre, és csak utána ellenőrizd.</p>
      <Board box="0 0 600 300" label="Pontfelhő és a forgatható tengely">
        <line {...line(deg, 290)} stroke="var(--c-accent)" strokeWidth="2.5" />
        {shown && <line {...line(trueDeg, 290)} stroke="var(--c-ink)" strokeWidth="1.5" strokeDasharray="6 6" />}
        {pts.map((p, i) => {
          const u = p[0] * c + p[1] * s;
          const o = at(p[0], p[1]), q = at(u * c, u * s);
          return <g key={i}><line x1={o.x} y1={o.y} x2={q.x} y2={q.y} stroke="var(--c-line)" strokeWidth="1.5" /><circle cx={o.x} cy={o.y} r="4.5" fill="var(--c-muted)" /><circle cx={q.x} cy={q.y} r="3.5" fill="var(--c-accent)" /></g>;
        })}
      </Board>
      <Slider label="Irány" value={deg} min={0} max={179} step={1} show={`${deg}°`} onChange={(v) => { setDeg(v); setShown(false); }} />
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-main" onClick={() => { setShown(true); recordGame("fokomponens", win ? 1 : 0, 1); }}>Ellenőrzés</button>
        <button type="button" className="btn" onClick={() => { setSeed(seed + 1); setDeg(0); setShown(false); }}><Shuffle size={17} /> Másik felhő</button>
      </div>
      {shown && (
        <Verdict ok={win}>
          <p>A tengelyed a teljes szórásnégyzet <b>{hu((100 * kept) / total, 1)}%</b>-át őrzi meg. Az első főkomponens {hu((100 * top) / total, 1)}%-ot tart meg, tőle {hu(off, 0)} fokra vagy.</p>
          {win ? (
            <p>A legtöbb szórást megőrző irány egyben az, amelyiknél a szürke merőleges szakaszok négyzetösszege a legkisebb. A teljes szórás állandó, ezért ami a tengelyen nem marad meg, az a merőleges hiba. Az irány a kovarianciamátrix legnagyobb sajátértékéhez tartozó sajátvektor.</p>
          ) : (
            <p>A szaggatott vonal a jó irány. Figyeld a zöld pontokat: akkor jó a tengely, ha a lehető legszélesebben szóródnak rajta.</p>
          )}
        </Verdict>
      )}
    </div>
  );
}
