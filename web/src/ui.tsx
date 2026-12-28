import { memo, useEffect, useState, type ReactNode } from "react";
import katex from "katex";
import { CircleAlert, CircleCheck, CircleDashed, CircleDot, type LucideIcon } from "lucide-react";
import { content, subById, type Topic } from "./lib/content";
import { href } from "./lib/router";
import { topicState, type State, type Status } from "./lib/state";
import { cx } from "./lib/util";

/* ---------- Képletes szöveg ---------- */

const unesc = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const cache = new Map<string, string>();
function withMath(html: string) {
  const hit = cache.get(html);
  if (hit !== undefined) return hit;
  const tex = (t: string, displayMode: boolean) => katex.renderToString(unesc(t), { displayMode, throwOnError: false, strict: "ignore" });
  const out = html
    .replace(/<span class="m">([\s\S]*?)<\/span>/g, (_, t) => tex(t, false))
    .replace(/<div class="mm">([\s\S]*?)<\/div>/g, (_, t) => `<div class="mm">${tex(t, true)}</div>`);
  cache.set(html, out);
  return out;
}
/** quiet: a rövidítések magyarázata addig nem jelenik meg, amíg a válasz rejtve van. */
export const Rich = memo(function Rich({ html, className, inline, quiet }: { html: string; className?: string; inline?: boolean; quiet?: boolean }) {
  const inner = { __html: withMath(html) };
  const q = quiet ? "" : undefined;
  return inline ? <span data-quiet={q} className={className} dangerouslySetInnerHTML={inner} /> : <div data-quiet={q} className={cx("prose", className)} dangerouslySetInnerHTML={inner} />;
});

/** Egyetlen rövidítés a felület saját szövegében; at: melyik altétel jelentése kell. */
export function Abbr({ t, at }: { t: string; at: string }) {
  const same = content.abbr.flatMap((a, i) => (a.term === t ? [{ i, in: a.in }] : []));
  const hit = same.find((a) => a.in?.some((x) => at === x || at.startsWith(`${x}.`))) ?? same.find((a) => !a.in);
  return hit ? <abbr data-ab={hit.i}>{t}</abbr> : <>{t}</>;
}

/* ---------- Státusz ---------- */

export const STATUS: Record<Status, { label: string; icon: LucideIcon; text: string; bg: string }> = {
  unseen: { label: "Új", icon: CircleDashed, text: "text-muted", bg: "bg-line" },
  red: { label: "Gyenge", icon: CircleAlert, text: "text-red", bg: "bg-red" },
  amber: { label: "Bizonytalan", icon: CircleDot, text: "text-amber", bg: "bg-amber" },
  green: { label: "Biztos", icon: CircleCheck, text: "text-green", bg: "bg-green" },
};
export function StatusIcon({ status, size = 18, className }: { status: Status; size?: number; className?: string }) {
  const { icon: Icon, text, label } = STATUS[status];
  return <Icon size={size} className={cx("shrink-0", text, className)} aria-label={label} />;
}
export function StatusPicker({ value, onChange }: { value: Status; onChange: (s: Status) => void }) {
  return (
    <div role="group" aria-label="Mennyire tudod?" className="flex flex-wrap gap-2">
      {(["red", "amber", "green"] as const).map((s) => (
        <button key={s} type="button" aria-pressed={value === s} onClick={() => onChange(s)} className={cx("btn", value === s && "border-ink")}>
          <StatusIcon status={s} /> {STATUS[s].label}
        </button>
      ))}
    </div>
  );
}

/** Egy tétel altételei egy sorban, állapot szerint színezve. */
export function SubStrip({ topic, state, tall }: { topic: Topic; state: State; tall?: boolean }) {
  const ts = topicState(state, topic.id);
  return (
    <div className="flex gap-1">
      {ts.subtopics.map((s) => {
        const title = `${s.id} ${subById.get(s.id)?.title}: ${STATUS[s.status].label}`;
        return (
          <a key={s.id} href={href(`lecke/${s.id}`)} title={title} aria-label={title} className={cx("group flex min-w-0 max-w-14 flex-1 items-center", tall ? "h-9" : "h-6")}>
            <span className={cx("block w-full rounded-sm transition-[height] group-hover:h-5", tall ? "h-3.5" : "h-2.5", STATUS[s.status].bg)} />
          </a>
        );
      })}
    </div>
  );
}

/* ---------- Szerkezet ---------- */

export function Page({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return <div className={cx("mx-auto w-full px-4 pt-6 sm:px-8 sm:pt-10", wide ? "max-w-[92rem]" : "max-w-5xl")}>{children}</div>;
}
export function Title({ children, lead }: { children: ReactNode; lead?: ReactNode }) {
  return (
    <header className="mb-8">
      <h1 className="font-serif text-2xl font-semibold leading-tight sm:text-3xl">{children}</h1>
      {lead && <p className="mt-2 max-w-[62ch] text-muted">{lead}</p>}
    </header>
  );
}
export function Section({ title, aside, children, className }: { title: ReactNode; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("mt-12", className)}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 className="font-serif text-xl font-semibold leading-snug">{title}</h2>
        {aside && <div className="text-sm text-muted">{aside}</div>}
      </div>
      {children}
    </section>
  );
}
export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full overflow-x-auto rounded-md border border-line bg-surface p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx("min-h-9 whitespace-nowrap rounded-sm px-3 text-sm font-semibold transition-colors", value === o.value ? "bg-accent text-accent-ink" : "text-muted hover:text-ink")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function useMedia(query: string) {
  const [on, set] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const m = matchMedia(query);
    const f = () => set(m.matches);
    f();
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, [query]);
  return on;
}
