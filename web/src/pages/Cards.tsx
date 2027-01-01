import { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpen, Search } from "lucide-react";
import { cardsBySub, content, EXAM, subById, TYPE_LABEL, type Card, type CardType } from "../lib/content";
import { planToday, topicsIn } from "../lib/progress";
import { CopyMarkdown } from "../CopyMarkdown";
import { cardMarkdown, markdown } from "../lib/markdown";
import { go, href, useRoute } from "../lib/router";
import { fmtWait, inDeck, isDue, newQuota, preview, rate, recallAt, type Grade } from "../lib/srs";
import { getState, subState, update, useStore, type State } from "../lib/state";
import { fold, strip } from "../lib/util";
import { Page, Rich, Segmented } from "../ui";

type Mode = "due" | "exam" | "free";
const GRADES: { g: Grade; label: string; hint: string; tone: string }[] = [
  { g: 1, label: "Újra", hint: "nem tudtam", tone: "text-red" },
  { g: 2, label: "Nehéz", hint: "megvolt, de nehezen", tone: "text-amber" },
  { g: 3, label: "Jó", hint: "tudtam", tone: "text-green" },
  { g: 4, label: "Könnyű", hint: "azonnal", tone: "text-accent" },
];
const SOON = 20 * 60_000;

/** Új kártyák sorrendje: előbb az, aminek a leckéjét már átvetted, aztán a mai terv, végül a naptár. */
function freshOrder(s: State) {
  const today = topicsIn(planToday()?.focus ?? "");
  const rank = (c: Card) => (subState(s, c.sub)?.status !== "unseen" ? 0 : today.includes(c.topic) ? 1 : 2);
  const day = (c: Card) => subById.get(c.sub)?.topic.plannedDay ?? "";
  return (a: Card, b: Card) => rank(a) - rank(b) || a.tier - b.tier || day(a).localeCompare(day(b)) || a.id.localeCompare(b.id);
}

function pick(pool: Card[], mode: Mode, narrowed: boolean, avoid?: string): Card | null {
  const s = getState();
  const now = Date.now();
  const others = pool.filter((c) => c.id !== avoid);
  if (mode === "free") return others[Math.floor(Math.random() * others.length)] ?? pool[0] ?? null;
  if (mode === "exam") return others.filter((c) => s.cardStates[c.id]).sort((a, b) => recallAt(s.cardStates[a.id], EXAM) - recallAt(s.cardStates[b.id], EXAM))[0] ?? null;
  const due = pool.filter((c) => isDue(s, c, now)).sort((a, b) => s.cardStates[a.id].due - s.cardStates[b.id].due);
  if (due.length) return due.find((c) => c.id !== avoid) ?? due[0];
  // Szűkített paklinál (egy altétel vagy tétel) nincs napi korlát: ott te döntesz a mennyiségről.
  if (narrowed || newQuota(s).today > 0) {
    const fresh = pool.filter((c) => !s.cardStates[c.id]).sort(freshOrder(s))[0];
    if (fresh) return fresh;
  }
  return pool.filter((c) => s.cardStates[c.id] && s.cardStates[c.id].due - now < SOON).sort((a, b) => s.cardStates[a.id].due - s.cardStates[b.id].due)[0] ?? null;
}

function Filters({ sub, topic, type, set }: { sub: string; topic: string; type: string; set: (k: string, v: string) => void }) {
  return (
    <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:min-w-0 sm:flex-wrap">
      <select className="field" aria-label="Tétel" value={sub || topic} onChange={(e) => set("tetel", e.target.value)}>
        <option value="">Minden tétel</option>
        {sub && <option value={sub}>{sub} {subById.get(sub)?.title}</option>}
        {content.topics.map((t) => <option key={t.id} value={t.id}>{t.id} {t.shortTitle}</option>)}
      </select>
      <select className="field" aria-label="Kártyatípus" value={type} onChange={(e) => set("tipus", e.target.value)}>
        <option value="">Minden típus</option>
        {(Object.keys(TYPE_LABEL) as CardType[]).map((k) => <option key={k} value={k}>{TYPE_LABEL[k]}</option>)}
      </select>
    </div>
  );
}

function CardCopy({ card }: { card: Card }) {
  return <div className="mt-4 flex flex-wrap gap-2">
    <CopyMarkdown label="Válasz másolása" getText={() => cardMarkdown(card, false)} />
    <CopyMarkdown label="Teljes kártya másolása" getText={() => cardMarkdown(card, true)} />
  </div>;
}

function CardView({ card, mode, onNext }: { card: Card; mode: Mode; onNext: () => void }) {
  const [shown, setShown] = useState(false);
  const cs = getState().cardStates[card.id];
  const waits = useMemo(() => preview(cs), [card.id, cs]);
  const grade = useCallback((g: Grade) => { if (mode !== "free") rate(card, g); onNext(); }, [card, mode, onNext]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      if (e.code === "Space" && !shown && !el.closest("button, a, summary")) { e.preventDefault(); setShown(true); }
      else if (shown && /^[1-4]$/.test(e.key)) grade(+e.key as Grade);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [shown, grade]);

  const sub = subById.get(card.sub);
  return (
    <article className="mx-auto max-w-3xl">
      <div className="rounded-lg border border-line bg-surface">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line px-5 py-3 text-sm text-muted sm:px-8">
          <span className="min-w-0">{card.sub} <Rich inline quiet={!shown} html={sub?.titleH ?? ""} /></span>
          <span>{TYPE_LABEL[card.type]}{!cs && ", új"}</span>
        </div>
        <div className="min-h-56 px-5 py-7 sm:px-8 sm:py-9">
          <Rich quiet={!shown} html={card.front} className="text-xl font-semibold leading-snug" />
          {!shown && <CopyMarkdown label="Kérdés másolása" getText={() => markdown(card.front)} className="mt-4" />}
          {shown && (
            <div aria-live="polite" className="mt-7 border-t border-line pt-7">
              <Rich html={card.back} className="text-lg" />
              {card.explain && <Rich html={card.explain} className="mt-6 border-l-2 border-accent pl-4 text-muted" />}
              {card.example && (
                <div className="mt-5">
                  <p className="text-sm font-semibold">Például</p>
                  <Rich html={card.example} className="mt-1" />
                </div>
              )}
              <CardCopy card={card} />
              <a href={href(`lecke/${card.sub}`)} className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-accent hover:underline"><BookOpen size={16} /> Lecke megnyitása</a>
            </div>
          )}
        </div>
      </div>
      <div className="sticky bottom-[calc(4rem+var(--dock))] mt-4 bg-bg py-2 lg:bottom-0">
        {!shown ? (
          <button type="button" className="btn btn-main w-full py-3 text-base" onClick={() => setShown(true)}>Válasz</button>
        ) : mode === "free" ? (
          <button type="button" className="btn btn-main w-full py-3 text-base" onClick={onNext}>Következő</button>
        ) : (
          <div className="grid grid-cols-4 gap-2">
            {GRADES.map((x) => (
              <button key={x.g} type="button" title={x.hint} onClick={() => grade(x.g)} className="btn flex-col gap-0 px-1 py-2">
                <span className={x.tone}>{x.label}</span>
                <span className="text-xs font-normal text-muted">{fmtWait(waits[x.g])}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <p className="mt-2 hidden text-center text-sm text-muted lg:block">Szóköz: válasz. 1–4: értékelés. „Újra”, ha nem tudtad; a „Nehéz” már sikeres felidézés.</p>
    </article>
  );
}

function Browse({ pool }: { pool: Card[] }) {
  const s = useStore();
  const [q, setQ] = useState("");
  const hay = useMemo(() => new Map(pool.map((c) => [c.id, fold(strip(`${c.front} ${c.back} ${c.explain}`))])), [pool]);
  const hits = pool.filter((c) => hay.get(c.id)!.includes(fold(q.trim())));
  const groups = [...new Set(hits.map((c) => c.sub))];
  return (
    <>
      <label className="relative block max-w-md">
        <Search size={17} className="absolute left-3 top-3 text-muted" />
        <input type="search" className="field w-full pl-9" placeholder="Keresés a kártyákban" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <p className="text-sm text-muted">{hits.length} kártya</p>
        {hits.length > 0 && <CopyMarkdown label="Listázott kártyák másolása" getText={() => ["# Tanulókártyák", ...hits.map((c, i) => `## ${i + 1}. kártya (${c.sub})\n\n${cardMarkdown(c, true)}`)].join("\n\n")} />}
      </div>
      {groups.map((g) => (
        <section key={g} className="mt-8">
          <h2 className="font-serif text-lg font-semibold"><a className="hover:text-accent" href={href(`lecke/${g}`)}>{g} <Rich inline html={subById.get(g)?.titleH ?? ""} /></a></h2>
          <ul className="mt-2 border-t border-line">
            {hits.filter((c) => c.sub === g).map((c) => (
              <li key={c.id} className="border-b border-line">
                <details>
                  <summary className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-4 py-3">
                    <Rich inline html={c.front.replace(/<\/?p>/g, " ")} className="font-semibold" />
                    <span className="text-right text-sm text-muted">{TYPE_LABEL[c.type]}{s.cardStates[c.id] ? `, ${Math.round(recallAt(s.cardStates[c.id], Date.now()) * 100)}%` : ""}</span>
                  </summary>
                  <div className="max-w-[68ch] pb-5">
                    <Rich html={c.back} />
                    {c.explain && <Rich html={c.explain} className="mt-3 border-l-2 border-accent pl-4 text-muted" />}
                    {c.example && <Rich html={c.example} className="mt-3" />}
                    <CardCopy card={c} />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

export function Cards({ browse }: { browse: boolean }) {
  const s = useStore();
  const { query } = useRoute();
  const sub = cardsBySub.has(query.get("altetel") ?? "") ? query.get("altetel")! : "";
  const topic = query.get("tetel") ?? "";
  const type = query.get("tipus") ?? "";
  const narrowed = !!(sub || topic);
  const [mode, setMode] = useState<Mode>("due");
  const deck = s.settings.deck;

  // Szűkített nézetben a teljes anyag jön, különben a beállított pakli.
  const pool = useMemo(
    () => content.cards.filter((c) => (sub ? c.sub === sub : !topic || c.topic === topic) && (!type || c.type === type) && (narrowed || browse || inDeck(getState())(c))),
    [sub, topic, type, deck, browse],
  );
  const [turn, setTurn] = useState(0);
  const [last, setLast] = useState<string>();
  const card = useMemo(() => (browse ? null : pick(pool, mode, narrowed, last)), [pool, mode, turn, browse]);
  const next = useCallback(() => { setLast(card?.id); setTurn((t) => t + 1); }, [card]);

  const set = (k: string, v: string) => {
    const p = new URLSearchParams(query);
    if (k === "tetel") p.delete("altetel");
    if (v) p.set(k, v); else p.delete(k);
    go(`kartyak${browse ? "/lista" : ""}?${p}`);
  };
  const due = pool.filter((c) => isDue(s, c)).length;
  const fresh = pool.filter((c) => !s.cardStates[c.id]).length;
  const quota = newQuota(s);

  return (
    <Page>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-serif text-2xl font-semibold">Kártyák</h1>
        <Segmented label="Mód" value={browse ? "list" : mode} onChange={(v) => { if (v === "list") go(`kartyak/lista?${query}`); else { setMode(v as Mode); if (browse) go(`kartyak?${query}`); } }} options={[{ value: "due", label: "Esedékes" }, { value: "exam", label: "Leggyengébb" }, { value: "free", label: "Szabadon" }, { value: "list", label: "Lista" }]} />
      </div>
      <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
        <Filters sub={sub} topic={topic} type={type} set={set} />
        {!browse && (
          <p className="text-sm text-muted">
            {mode === "due" && <>{due} ismétlés, {narrowed ? fresh : Math.min(fresh, quota.today)} új</>}
            {mode === "exam" && "Előre az, amit a vizsga napjára a legvalószínűbben elfelejtesz"}
            {mode === "free" && "Itt nem változik az ütemezés"}
          </p>
        )}
      </div>

      {browse ? (
        <Browse pool={pool} />
      ) : card ? (
        <CardView key={`${card.id}-${turn}`} card={card} mode={mode} onNext={next} />
      ) : (
        <div className="mx-auto max-w-3xl rounded-lg border border-line bg-surface px-6 py-10 text-center">
          <h2 className="font-serif text-xl font-semibold">{mode === "exam" ? "Még nincs látott kártya" : pool.length === 0 ? "Nincs ilyen kártya" : "Mára kész vagy"}</h2>
          <p className="mx-auto mt-2 max-w-[48ch] text-muted">
            {mode === "exam" ? "Ez a mód a már látott kártyáidat rendezi. Kezdd az esedékesekkel." : pool.length === 0 ? "Lazíts a szűrésen." : `Ma ${quota.done} új kártyát vettél fel. A következő ismétlések maguktól megjelennek, amikor esedékesek.`}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {mode === "due" && <button type="button" className="btn" onClick={() => setMode("free")}>Szabad gyakorlás</button>}
            {!narrowed && deck === "base" && <button type="button" className="btn" onClick={() => update((d) => { d.settings.deck = "all"; })}>Mélyítő kártyák bekapcsolása</button>}
            <a className="btn" href={href("tetelek")}>Vissza a leckékhez</a>
          </div>
        </div>
      )}
      {!browse && !narrowed && (
        <div className="mx-auto mt-10 flex max-w-3xl flex-wrap items-center justify-between gap-3 border-t border-line pt-5 text-sm text-muted">
          <span>{deck === "base" ? "Alappakli: ami az átmenéshez kell." : "Teljes pakli, a mélyítő kártyákkal együtt."}</span>
          <Segmented label="Pakli" value={deck} onChange={(v) => update((d) => { d.settings.deck = v; })} options={[{ value: "base", label: "Alap" }, { value: "all", label: "Teljes" }]} />
        </div>
      )}
    </Page>
  );
}

