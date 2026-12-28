import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, Shuffle } from "lucide-react";
import { content, topicById, type Question } from "../lib/content";
import { go, href } from "../lib/router";
import { topicState, update, useStore } from "../lib/state";
import { cx, fmtClock, fmtDate, dayKey, shuffle } from "../lib/util";
import { Page, Rich, Section, StatusIcon, Title } from "../ui";

type Phase = "prep" | "talk" | "ask" | "score";
const PHASES: { id: Phase; label: string; sec: number }[] = [
  { id: "prep", label: "Vázlat", sec: 600 },
  { id: "talk", label: "Felelet", sec: 600 },
  { id: "ask", label: "Kérdések", sec: 300 },
  { id: "score", label: "Értékelés", sec: 0 },
];
const RUBRIC = [
  { id: "clarity", label: "Fogalmak", hint: "Saját szavaiddal is pontos voltál?" },
  { id: "structure", label: "Felépítés", hint: "Fogalom, működés, példa, korlát" },
  { id: "defense", label: "Védhetőség", hint: "Meg tudtad indokolni, mikor mit választanál?" },
  { id: "terms", label: "Szaknyelv", hint: "Magyar szakszavak, friss változások" },
];

function Timer({ sec, onDone }: { sec: number; onDone: () => void }) {
  const [left, setLeft] = useState(sec);
  const [run, setRun] = useState(false);
  const end = useRef(0);
  useEffect(() => {
    if (!run) return;
    end.current = Date.now() + left * 1000;
    const h = setInterval(() => {
      const n = Math.max(0, Math.round((end.current - Date.now()) / 1000));
      setLeft(n);
      if (n === 0) { clearInterval(h); setRun(false); beep(); onDone(); }
    }, 250);
    return () => clearInterval(h);
  }, [run]);
  return (
    <div className="flex items-center gap-4">
      <span role="timer" className={cx("font-serif text-3xl font-semibold tabular-nums", left <= 60 && "text-red")}>{fmtClock(left)}</span>
      <button type="button" className="btn" disabled={left === 0} onClick={() => setRun(!run)}>{run ? <><Pause size={17} /> Szünet</> : <><Play size={17} /> Indítás</>}</button>
    </div>
  );
}
function beep() {
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    g.gain.value = 0.15;
    o.frequency.value = 660;
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.4);
  } catch { /* hang nélkül is működik */ }
}

function Exam({ id }: { id: string }) {
  const topic = topicById.get(id)!;
  const f = content.feynman[id];
  const [phase, setPhase] = useState<Phase>("prep");
  const [over, setOver] = useState(false);
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [score, setScore] = useState<Record<string, number>>({});
  const [ticked, setTicked] = useState<Set<number>>(new Set());
  const [saved, setSaved] = useState(false);
  const asked = useMemo<Question[]>(() => {
    const all = topic.subs.flatMap((s) => shuffle(s.lesson?.questions.filter((q) => q.level > 1) ?? []).slice(0, 1));
    return shuffle(all).slice(0, 4);
  }, [id]);
  const at = PHASES.findIndex((p) => p.id === phase);
  const move = (p: Phase) => { setPhase(p); setOver(false); };
  const total = RUBRIC.reduce((a, r) => a + (score[r.id] ?? 0), 0);
  const complete = RUBRIC.every((r) => score[r.id]);

  const save = () => {
    update((d) => {
      const t = topicState(d, id);
      t.oralScore = total;
      t.recallAttempts++;
      t.lastReviewed = new Date().toISOString();
      t.status = total >= 13 ? "green" : total >= 9 ? "amber" : "red";
      d.history.push({ at: t.lastReviewed, topic: id, score: total, rubric: { ...score } });
    });
    setSaved(true);
  };

  return (
    <>
      <h2 className="font-serif text-2xl font-semibold leading-tight">{topic.id}. <Rich inline quiet={phase !== "score"} html={topic.shortTitleH} /></h2>
      <p className="mt-2 max-w-[75ch] font-serif text-muted"><Rich inline quiet={phase !== "score"} html={topic.titleH} /></p>

      <ol className="mt-7 grid grid-cols-4 gap-1.5">
        {PHASES.map((p, i) => (
          <li key={p.id}>
            <button type="button" onClick={() => move(p.id)} aria-current={p.id === phase ? "step" : undefined} className={cx("w-full border-t-4 pt-2 text-left text-sm font-semibold", i <= at ? "border-accent" : "border-line", p.id === phase ? "text-ink" : "text-muted hover:text-ink")}>{p.label}</button>
          </li>
        ))}
      </ol>

      <div className="mt-7 grid gap-6">
        {phase !== "score" && <Timer key={phase} sec={PHASES[at].sec} onDone={() => setOver(true)} />}
        {over && <p role="status" className="font-semibold text-red">Lejárt az idő.</p>}

        {phase === "prep" && (
          <>
            <p className="max-w-[65ch]">Papírra, kulcsszavakban. Öt-hat pont elég: miből indulsz, mi a lényeg, milyen példát mondasz, hol a korlátja. A jegyzeteidet ne nyisd meg.</p>
            <button type="button" className="btn btn-main w-fit" onClick={() => move("talk")}>Kész a vázlat, felelek</button>
          </>
        )}
        {phase === "talk" && (
          <>
            <p className="max-w-[65ch]">Beszélj hangosan, megállás nélkül. Ha elakadsz, mondd ki, mit tudsz biztosan, és menj a következő pontra. Telefonnal felveheted, a visszahallgatás sokat mutat.</p>
            <button type="button" className="btn btn-main w-fit" onClick={() => move("ask")}>Befejeztem, jöhetnek a kérdések</button>
          </>
        )}
        {phase === "ask" && (
          <>
            <ol className="border-t border-line">
              {asked.map((q, i) => (
                <li key={i} className="border-b border-line py-4">
                  <p className="max-w-[65ch] text-lg font-semibold"><Rich inline quiet={!open.has(i)} html={q.q} /></p>
                  <div className="mt-3">
                    {open.has(i) ? <Rich html={q.a} className="max-w-[68ch] border-l-2 border-accent pl-4" /> : <button type="button" className="btn" onClick={() => setOpen(new Set(open).add(i))}>Mintaválasz</button>}
                  </div>
                </li>
              ))}
            </ol>
            <button type="button" className="btn btn-main w-fit" onClick={() => move("score")}>Tovább az értékeléshez</button>
          </>
        )}
        {phase === "score" && (
          <div className="grid gap-10 lg:grid-cols-2">
            <div>
              <h3 className="font-serif text-lg font-semibold">Mi hangzott el?</h3>
              <ul className="mt-3">
                {f?.checklist.map((x, i) => (
                  <li key={i}>
                    <label className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-2 py-1.5">
                      <input type="checkbox" className="mt-1.5 size-4.5 accent-accent" checked={ticked.has(i)} onChange={() => { const n = new Set(ticked); if (!n.delete(i)) n.add(i); setTicked(n); }} />
                      <Rich inline html={x} />
                    </label>
                  </li>
                ))}
              </ul>
              <h3 className="mt-7 font-serif text-lg font-semibold">Ezekre készülj</h3>
              <ul className="prose mt-2 list-disc pl-5 text-muted">{f?.traps.map((x, i) => <li key={i}><Rich inline html={x} /></li>)}</ul>
            </div>
            <div>
              <h3 className="font-serif text-lg font-semibold">Pontozd magad, vagy pontozzon a társad</h3>
              {RUBRIC.map((r) => (
                <div key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-line py-3">
                  <span><span className="block font-semibold">{r.label}</span><span className="text-sm text-muted">{r.hint}</span></span>
                  <span role="group" aria-label={`${r.label}, 1–4 pont`} className="flex gap-1">
                    {[1, 2, 3, 4].map((n) => <button key={n} type="button" disabled={saved} aria-pressed={score[r.id] === n} onClick={() => setScore({ ...score, [r.id]: n })} className={cx("btn w-10 px-0", score[r.id] === n && "border-accent bg-accent text-accent-ink")}>{n}</button>)}
                  </span>
                </div>
              ))}
              <div className="mt-5 flex flex-wrap items-center gap-4">
                <button type="button" className="btn btn-main" disabled={!complete || saved} onClick={save}>{saved ? "Elmentve" : "Eredmény mentése"}</button>
                <span className="font-serif text-xl font-semibold">{total} / 16</span>
              </div>
              {saved && <p className="mt-4 text-sm text-muted">Amit kihagytál, annak nyisd meg a leckéjét: <a className="font-semibold text-accent hover:underline" href={href(`tetel/${id}`)}>{topic.id} altételei</a>. Két nap múlva érdemes újra felelni belőle.</p>}
            </div>
          </div>
        )}
      </div>
    </>
  );
}

export function Oral({ preset }: { preset: string }) {
  const s = useStore();
  const [pool, setPool] = useState("");
  const [round, setRound] = useState(0);
  const valid = topicById.has(preset);
  const draw = () => {
    let xs = s.topics.filter((t) => t.id !== preset);
    if (pool === "E" || pool === "G") xs = xs.filter((t) => t.id.startsWith(pool));
    if (pool === "weak") xs = xs.filter((t) => t.status !== "green");
    const t = shuffle(xs)[0] ?? shuffle(s.topics)[0];
    setRound(round + 1);
    go(`felelet/${t.id}`);
  };
  return (
    <Page>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        {valid ? <span className="text-sm text-muted">Próbafelelet</span> : <Title lead="Tíz perc vázlat, tíz perc felelet, néhány bizottsági kérdés, a végén értékelés. Úgy hat a legtöbbet, ha hangosan mondod, és a tételt nem te választod.">Próbafelelet</Title>}
        <div className="flex flex-wrap gap-2">
          <select className="field" aria-label="Miből húzzunk?" value={pool} onChange={(e) => setPool(e.target.value)}>
            <option value="">Mind a 13 tételből</option>
            <option value="E">Elméletiből</option>
            <option value="G">Gyakorlatiból</option>
            <option value="weak">Amiből még nem ment jól</option>
          </select>
          <button type="button" className={cx("btn", !valid && "btn-main")} onClick={draw}><Shuffle size={17} /> Tételhúzás</button>
        </div>
      </div>
      {valid && <Exam key={`${preset}-${round}`} id={preset} />}
      {s.history.length > 0 && (
        <Section title="Eddigi feleletek">
          <ul className="border-t border-line">
            {[...s.history].reverse().slice(0, 12).map((h, i) => (
              <li key={i} className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-line py-2.5">
                <StatusIcon status={h.score >= 13 ? "green" : h.score >= 9 ? "amber" : "red"} />
                <a href={href(`tetel/${h.topic}`)} className="truncate hover:text-accent">{h.topic} {topicById.get(h.topic)?.shortTitle}</a>
                <span className="text-sm text-muted">{h.score} / 16, {fmtDate(dayKey(new Date(h.at)))}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </Page>
  );
}
