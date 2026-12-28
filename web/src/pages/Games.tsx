import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, RotateCcw, X } from "lucide-react";
import { ALL_GAMES, LABS } from "../games/registry";
import { content, subById, type OrderGame, type SortGame } from "../lib/content";
import { href } from "../lib/router";
import { getState, recordGame, useStore } from "../lib/state";
import { cx, shuffle } from "../lib/util";
import { Page, Rich, Section, Title } from "../ui";

const ROUND = 10;

/** Előre kerül, amit legutóbb elrontottál, a többi véletlen sorrendben jön. */
function dealItems(g: SortGame) {
  const missed = (getState().games[g.id]?.missed ?? []).filter((i) => i < g.items.length);
  const rest = shuffle(g.items.map((_, i) => i).filter((i) => !missed.includes(i)));
  return shuffle([...missed, ...rest].slice(0, ROUND));
}

function Sort({ g }: { g: SortGame }) {
  const [queue, setQueue] = useState(() => dealItems(g));
  const [at, setAt] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [wrong, setWrong] = useState<number[]>([]);
  const item = g.items[queue[at]];
  const end = at >= queue.length;

  const answer = useCallback((o: number) => {
    if (pick !== null || !item) return;
    setPick(o);
    if (o !== item.answer) setWrong((w) => [...w, queue[at]]);
  }, [pick, item, queue, at]);
  const next = useCallback(() => {
    if (at + 1 === queue.length) recordGame(g.id, queue.length - wrong.length, queue.length, wrong);
    setAt(at + 1);
    setPick(null);
  }, [at, queue, wrong, g.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (end || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const n = Number(e.key);
      if (pick === null && n >= 1 && n <= g.options.length) answer(n - 1);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [answer, end, pick, g.options.length]);

  if (end) {
    return (
      <div>
        <p className="font-serif text-2xl font-semibold">{queue.length - wrong.length} / {queue.length}</p>
        <p className="mt-1 max-w-[62ch] text-muted">{wrong.length ? "Amit elrontottál, a következő körben biztosan visszajön." : "Hibátlan kör. Pár nap múlva érdemes megismételni."}</p>
        {wrong.length > 0 && (
          <ul className="mt-6 max-w-[72ch] border-t border-line">
            {wrong.map((i) => (
              <li key={i} className="border-b border-line py-4">
                <Rich html={g.items[i].text} />
                <p className="mt-2 font-semibold text-accent"><Rich inline html={g.optionsH[g.items[i].answer]} /></p>
                <Rich html={g.items[i].why} className="text-muted" />
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="btn btn-main mt-6" onClick={() => { setQueue(dealItems(g)); setAt(0); setWrong([]); setPick(null); }}><RotateCcw size={17} /> Új kör</button>
      </div>
    );
  }
  return (
    <div className="max-w-3xl">
      <p className="text-sm text-muted">{at + 1}. a {queue.length} közül, eddig {at + (pick !== null ? 1 : 0) - wrong.length} jó</p>
      <div className="mt-3 min-h-36 rounded-lg border border-line bg-surface px-5 py-6 sm:px-8"><Rich quiet={pick === null} html={item.text} className="text-lg" /></div>
      <p className="mb-3 mt-6 font-semibold"><Rich inline quiet={pick === null} html={g.question} /></p>
      <div data-quiet={pick === null ? "" : undefined} className="grid gap-2 sm:grid-cols-2">
        {g.options.map((o, i) => {
          const right = pick !== null && i === item.answer;
          const bad = pick === i && !right;
          return (
            <button key={o} type="button" disabled={pick !== null} onClick={() => answer(i)} className={cx("flex min-h-12 items-center gap-3 rounded-md border bg-surface px-4 py-2 text-left font-semibold", right ? "border-green text-green" : bad ? "border-red text-red" : "border-line", pick === null ? "hover:border-accent" : !right && !bad && "text-muted")}>
              <span className="w-5 shrink-0 text-sm font-normal text-muted">{right ? <Check size={18} className="text-green" aria-label="Helyes" /> : bad ? <X size={18} className="text-red" aria-label="Téves" /> : i + 1}</span>
              <Rich inline html={g.optionsH[i]} />
            </button>
          );
        })}
      </div>
      <div aria-live="polite">
        {pick !== null && (
          <div className="mt-5">
            <Rich html={item.why} className="max-w-[68ch] border-l-2 border-accent pl-4" />
            <button type="button" autoFocus className="btn btn-main mt-5" onClick={next}>{at + 1 === queue.length ? "Eredmény" : "Következő"} <ArrowRight size={17} /></button>
          </div>
        )}
      </div>
    </div>
  );
}

function Order({ g }: { g: OrderGame }) {
  const [round, setRound] = useState(0);
  const pool = useMemo(() => {
    const idx = g.steps.map((_, i) => i);
    let s = shuffle(idx);
    while (s.every((x, i) => x === i)) s = shuffle(idx);
    return s;
  }, [g, round]);
  const [placed, setPlaced] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const good = placed.filter((x, i) => x === i).length;
  const left = pool.filter((i) => !placed.includes(i));
  const all = good === g.steps.length;
  return (
    <div className="max-w-3xl">
      <p className="text-lg"><Rich inline quiet={!checked} html={g.question} /></p>
      <p className="mt-1 text-sm text-muted">Kattints a lépésekre abban a sorrendben, ahogy követik egymást. Amit már beraktál, azt kattintással visszaveheted.</p>
      <ol className="mt-5 grid gap-2">
        {g.steps.map((_, i) => {
          const s = placed[i];
          const ok = checked && s === i;
          return (
            <li key={i} className="grid grid-cols-[1.75rem_minmax(0,1fr)] items-center gap-2">
              <span className="text-right font-serif font-semibold text-muted">{i + 1}.</span>
              {s === undefined ? (
                <span className="block min-h-12 rounded-md border border-dashed border-line" />
              ) : (
                <button type="button" disabled={checked} onClick={() => setPlaced(placed.filter((x) => x !== s))} className={cx("flex min-h-12 items-center justify-between gap-3 rounded-md border bg-surface px-4 py-2 text-left", !checked ? "border-line hover:border-accent" : ok ? "border-green" : "border-red")}>
                  <Rich inline quiet={!checked} html={g.steps[s]} />
                  {checked && (ok ? <Check size={18} className="shrink-0 text-green" aria-label="Jó helyen" /> : <X size={18} className="shrink-0 text-red" aria-label="Rossz helyen" />)}
                </button>
              )}
            </li>
          );
        })}
      </ol>
      {left.length > 0 ? (
        <div className="mt-6 grid gap-2 border-t border-line pt-6">
          {left.map((i) => <button key={i} type="button" onClick={() => setPlaced([...placed, i])} className="min-h-12 rounded-md bg-sunken px-4 py-2 text-left hover:bg-tint"><Rich inline quiet html={g.steps[i]} /></button>)}
        </div>
      ) : !checked ? (
        <button type="button" className="btn btn-main mt-6" onClick={() => { setChecked(true); recordGame(g.id, good, g.steps.length); }}>Ellenőrzés</button>
      ) : (
        <div role="status" className="mt-6">
          <p className="font-serif text-xl font-semibold">{all ? "Hibátlan" : `${good} / ${g.steps.length} lépés van a helyén`}</p>
          {!all && <ol className="prose mt-3 list-decimal pl-6">{g.steps.map((x, i) => <li key={i}><Rich inline html={x} /></li>)}</ol>}
          <Rich html={g.why} className="mt-4 max-w-[68ch] border-l-2 border-accent pl-4" />
          <button type="button" className="btn btn-main mt-6" onClick={() => { setPlaced([]); setChecked(false); setRound(round + 1); }}><RotateCcw size={17} /> Még egyszer</button>
        </div>
      )}
    </div>
  );
}

function Row({ id, title, detail }: { id: string; title: string; detail: string }) {
  const s = useStore();
  const r = s.games[id];
  return (
    <li className="border-b border-line">
      <a href={href(`jatekok/${id}`)} className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-3.5">
        <span className="min-w-0"><span className="block font-semibold group-hover:text-accent">{title}</span><span className="block text-sm text-muted">{detail}</span></span>
        <span className={cx("whitespace-nowrap text-sm", r ? (r.last === r.of ? "text-green" : "text-ink") : "text-muted")}>{r ? `${r.last} / ${r.of}` : "Új"}</span>
      </a>
    </li>
  );
}

export function Games({ id }: { id: string }) {
  const [topic, setTopic] = useState("");
  const lab = LABS.find((l) => l.id === id);
  const sort = content.games.sort.find((g) => g.id === id);
  const order = content.games.order.find((g) => g.id === id);
  const ref = ALL_GAMES.find((g) => g.id === id);
  if (ref) {
    return (
      <Page>
        <a href={href("jatekok")} className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-accent"><ArrowLeft size={16} /> Játékok</a>
        <h1 className="mb-7 mt-2 font-serif text-2xl font-semibold leading-tight sm:text-3xl">{ref.title}</h1>
        {lab ? <div className="max-w-3xl"><lab.view /></div> : sort ? <Sort g={sort} /> : order ? <Order g={order} /> : null}
        <p className="mt-10 border-t border-line pt-5 text-sm text-muted">
          Ehhez tartozó lecke: {ref.subs.map((x, i) => <span key={x}>{i > 0 && ", "}<a href={href(`lecke/${x}`)} className="font-semibold text-ink underline decoration-line underline-offset-4 hover:decoration-accent">{x} <Rich inline html={subById.get(x)?.titleH ?? ""} /></a></span>)}
        </p>
      </Page>
    );
  }
  const show = (subs: string[]) => !topic || subs.some((x) => x.startsWith(`${topic}.`));
  const labs = LABS.filter((l) => show(l.subs));
  const sorts = content.games.sort.filter((g) => show(g.subs));
  const orders = content.games.order.filter((g) => show(g.subs));
  return (
    <Page>
      <Title lead="Rövid gyakorlatok ott, ahol a kipróbálás vagy a megkülönböztetés többet ér egy újabb olvasásnál. Egy kör két-három perc.">Játékok</Title>
      <select className="field" aria-label="Tétel" value={topic} onChange={(e) => setTopic(e.target.value)}>
        <option value="">Minden tétel</option>
        {content.topics.map((t) => <option key={t.id} value={t.id}>{t.id} {t.shortTitle}</option>)}
      </select>
      {labs.length > 0 && <Section title="Kísérletek" aside="Célt kapsz, és magad állítod be"><ul className="border-t border-line">{labs.map((l) => <Row key={l.id} id={l.id} title={l.title} detail={`${l.subs[0]}. ${l.goal}`} />)}</ul></Section>}
      {sorts.length > 0 && <Section title="Melyik ez?" aside="Hasonló fogalmak szétválasztása"><ul className="border-t border-line">{sorts.map((g) => <Row key={g.id} id={g.id} title={g.title} detail={`${g.subs[0]}. ${g.options.join(", ")}`} />)}</ul></Section>}
      {orders.length > 0 && <Section title="Rakd sorba" aside="Folyamatok lépései"><ul className="border-t border-line">{orders.map((g) => <Row key={g.id} id={g.id} title={g.title} detail={`${g.subs[0]}. ${g.steps.length} lépés`} />)}</ul></Section>}
    </Page>
  );
}
