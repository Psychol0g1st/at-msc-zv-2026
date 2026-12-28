import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { cx } from "../lib/util";

export const hu = (n: number, digits = 2) => n.toLocaleString("hu-HU", { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Ismételhető véletlen, hogy mindenki ugyanazt az adatot lássa. */
export function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export function Tasks<T extends string>({ value, tasks, done, onChange }: { value: T; tasks: { id: T; label: string }[]; done: Set<string>; onChange: (t: T) => void }) {
  return (
    <div role="group" aria-label="Feladat" className="flex flex-wrap gap-2">
      {tasks.map((t, i) => (
        <button key={t.id} type="button" aria-pressed={value === t.id} onClick={() => onChange(t.id)} className={cx("btn", value === t.id && "border-accent bg-tint text-accent")}>
          {done.has(t.id) && <Check size={16} aria-label="Megoldva" />} {i + 1}. {t.label}
        </button>
      ))}
    </div>
  );
}

export function Slider({ label, value, min, max, step, show, onChange }: { label: string; value: number; min: number; max: number; step: number; show: string; onChange: (n: number) => void }) {
  return (
    <label className="block">
      <span className="flex justify-between gap-4 text-sm"><span className="font-semibold">{label}</span><span className="tabular-nums">{show}</span></span>
      <input type="range" className="mt-1.5 h-8 w-full accent-accent" min={min} max={max} step={step} value={value} aria-valuetext={show} onChange={(e) => onChange(+e.target.value)} />
    </label>
  );
}

export function Stat({ label, value, tone }: { label: ReactNode; value: ReactNode; tone?: "red" | "green" }) {
  return (
    <div className="border-t border-line pt-2">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={cx("font-serif text-xl font-semibold tabular-nums", tone === "red" && "text-red", tone === "green" && "text-green")}>{value}</dd>
    </div>
  );
}

export function Verdict({ ok, children }: { ok: boolean; children: ReactNode }) {
  return <div role="status" className={cx("prose max-w-[68ch] border-l-2 pl-4", ok ? "border-green" : "border-amber")}>{children}</div>;
}

export const Board = ({ children, box, label, onClick }: { children: ReactNode; box: string; label: string; onClick?: (x: number, y: number) => void }) => (
  <svg
    viewBox={box}
    role="img"
    aria-label={label}
    className={cx("w-full rounded-lg border border-line bg-surface", onClick && "cursor-crosshair")}
    onClick={(e) => {
      if (!onClick) return;
      const m = e.currentTarget.getScreenCTM();
      if (!m) return;
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
      onClick(p.x, p.y);
    }}
  >
    {children}
  </svg>
);
