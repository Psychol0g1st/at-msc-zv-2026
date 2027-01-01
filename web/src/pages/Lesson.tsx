import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, Clock, Eye, Layers, RotateCcw, X } from "lucide-react";
import { cardsBySub, content, LEVEL_LABEL, subById, type Lesson, type Question, type Quiz } from "../lib/content";
import { gamesFor } from "../games/registry";
import { CopyMarkdown } from "../CopyMarkdown";
import { Foundations } from "../Foundations";
import { Visualizations } from "../visuals/Visualizations";
import { aldineMarkdown, answerMarkdown, lessonMarkdown, markdown } from "../lib/markdown";
import { suggest } from "../lib/progress";
import { href, useRoute } from "../lib/router";
import { setSubStatus, subState, update, useStore, type SelfGrade, type View } from "../lib/state";
import { cx, dayKey } from "../lib/util";
import { Page, Rich, Section, Segmented, STATUS, StatusIcon, StatusPicker, Title, useMedia } from "../ui";

const SELF: { grade: SelfGrade; label: string }[] = [
  { grade: 1, label: "Nem ment" },
  { grade: 2, label: "Részben" },
  { grade: 3, label: "Ment" },
];

/** A lecke rövidítései kiírva: érintőképernyőn és billentyűzettel is olvasható. */
function Abbreviations({ ids }: { ids: number[] }) {
  return (
    <section className="mt-10 border-t border-line pt-6">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h3 className="font-serif text-lg font-semibold">Rövidítések ebben a leckében</h3>
        <a href={href("fogalmak/roviditesek")} className="text-sm font-semibold text-accent hover:underline">Mind a {content.abbr.length} rövidítés</a>
      </div>
      <dl className="gap-x-12 text-sm md:columns-2">
        {ids.map((i) => {
          const a = content.abbr[i];
          return (
            <div key={i} className="grid break-inside-avoid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-3 py-1">
              <dt className="font-semibold"><abbr data-ab={i}>{a.term}</abbr></dt>
              <dd>{a.full}{a.hu && <span className="text-muted">, {a.hu}</span>}</dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

function Reveal({ label, children, onOpen }: { label: string; children: ReactNode; onOpen?: () => void }) {
  const [open, set] = useState(false);
  if (open) return <>{children}</>;
  return <button type="button" className="btn" onClick={() => { set(true); onOpen?.(); }}><Eye size={17} /> {label}</button>;
}

function Pretest({ lesson }: { lesson: Lesson }) {
  const [open, setOpen] = useState(false);
  return (
    <aside className="mt-6 max-w-[72ch] rounded-lg bg-sunken px-5 py-4">
      <h2 className="font-semibold">Mielőtt elolvasod, tippelj</h2>
      <Rich quiet={!open} html={lesson.pretest.q} className="mt-1" />
      <div className="mt-3">
        <Reveal label="Megvan a tippem" onOpen={() => setOpen(true)}>
          <Rich html={lesson.pretest.a} className="border-l-2 border-accent pl-4" />
          <CopyMarkdown label="Válasz másolása" getText={() => answerMarkdown(lesson.pretest.q, lesson.pretest.a)} className="mt-3" />
        </Reveal>
      </div>
    </aside>
  );
}

function Explanation({ lesson }: { lesson: Lesson }) {
  return (
    <div className="min-w-0 max-w-[68ch]">
      <Rich html={lesson.plain} />
      <div className="mt-9 border-y border-line py-6">
        <h3 className="font-serif text-lg font-semibold"><span className="font-normal text-muted">Példa: </span><Rich inline html={lesson.example.title} /></h3>
        <Rich html={lesson.example.body} className="mt-3" />
      </div>
      <h3 className="mb-3 mt-9 font-serif text-lg font-semibold">Szavak, amelyeket érteni kell</h3>
      <dl className="grid gap-2.5">
        {lesson.terms.map((t, i) => (
          <div key={i} className="grid gap-x-5 sm:grid-cols-[12rem_minmax(0,1fr)]">
            <dt className="font-semibold leading-snug"><Rich inline html={t.term} /></dt>
            <dd className="text-muted"><Rich inline html={t.meaning} /></dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const Official = ({ html }: { html: string }) => <Rich html={html} className="font-serif text-[1rem] leading-relaxed" />;

/** Felidézés: előbb elmondod, utána pontonként összeveted. */
function Recall({ lesson, said, setSaid }: { lesson: Lesson; said: Set<number>; setSaid: (s: Set<number>) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Section title="Mondd el hangosan" aside="Könyv nélkül, egy-két percben">
      <p className="max-w-[68ch] text-lg"><Rich inline quiet={!open} html={lesson.question} /></p>
      <div className="mt-4">
        <Reveal label="Elmondtam, összevetem" onOpen={() => setOpen(true)}>
          <p className="mb-3 text-sm text-muted">Pipáld ki, amit te is mondtál. A bizottság ezeket a mondatokat várja.</p>
          <ul className="max-w-[72ch]">
            {lesson.sayIt.map((x, i) => {
              const on = said.has(i);
              return (
                <li key={i}>
                  <label className="grid grid-cols-[1.5rem_minmax(0,1fr)] items-start gap-3 py-2">
                    <input type="checkbox" className="mt-1.5 size-4.5 accent-accent" checked={on} onChange={() => { const n = new Set(said); if (on) n.delete(i); else n.add(i); setSaid(n); }} />
                    <span><Rich inline html={x} className={on ? "marker" : undefined} /></span>
                  </label>
                </li>
              );
            })}
          </ul>
        </Reveal>
      </div>
    </Section>
  );
}

function QuizItem({ quiz, n, given, onAnswer }: { quiz: Quiz; n: number; given: boolean | undefined; onAnswer: (ok: boolean) => void }) {
  const [pick, setPick] = useState<number | null>(null);
  return (
    <fieldset data-quiet={pick === null ? "" : undefined} className="max-w-[72ch]">
      <legend className="font-semibold">{n}. <Rich inline html={quiz.q} /></legend>
      <div className="mt-3 grid gap-2">
        {quiz.options.map((o, i) => {
          const done = pick !== null;
          const right = done && i === quiz.correct;
          const wrong = done && i === pick && !right;
          return (
            <button key={i} type="button" disabled={done} onClick={() => { setPick(i); onAnswer(i === quiz.correct); }} className={cx("grid min-h-11 grid-cols-[1.25rem_minmax(0,1fr)] items-start gap-3 rounded-md border bg-surface px-4 py-2.5 text-left", right ? "border-green" : wrong ? "border-red" : "border-line", !done && "hover:border-accent", done && !right && !wrong && "text-muted")}>
              <span className="mt-0.5">{right ? <Check size={18} className="text-green" aria-label="Helyes" /> : wrong ? <X size={18} className="text-red" aria-label="Téves" /> : <span className="text-muted">{"abcd"[i]}</span>}</span>
              <Rich inline html={o} />
            </button>
          );
        })}
      </div>
      <div aria-live="polite">{pick !== null && <Rich html={quiz.why} className="mt-3 border-l-2 border-accent pl-4" />}</div>
      {pick !== null && <CopyMarkdown label="Megoldás másolása" getText={() => `${answerMarkdown(quiz.q, quiz.options[quiz.correct])}\n\n${markdown(quiz.why)}`} className="mt-3" />}
      {pick === null && given !== undefined && <p className="mt-2 text-sm text-muted">Ma már válaszoltál erre: {given ? "helyesen" : "tévesen"}.</p>}
    </fieldset>
  );
}

function OpenQuestion({ q, grade, onGrade }: { q: Question; grade?: SelfGrade; onGrade: (g: SelfGrade) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="border-b border-line py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <p className="max-w-[65ch] font-semibold"><Rich inline quiet={!open} html={q.q} /></p>
        <span className="text-sm text-muted">{LEVEL_LABEL[q.level]}</span>
      </div>
      <div className="mt-3">
        <Reveal label="Válasz megnézése" onOpen={() => setOpen(true)}>
          <Rich html={q.a} className="max-w-[68ch] border-l-2 border-accent pl-4" />
          <div className="mt-3 flex flex-wrap gap-2">
            <div role="group" aria-label="Hogy ment?" className="flex flex-wrap gap-2">
              {SELF.map((s) => (
                <button key={s.grade} type="button" aria-pressed={grade === s.grade} onClick={() => onGrade(s.grade)} className={cx("btn", grade === s.grade && "border-accent bg-tint text-accent")}>{s.label}</button>
              ))}
            </div>
            <CopyMarkdown label="Válasz másolása" getText={() => answerMarkdown(q.q, q.a)} />
          </div>
        </Reveal>
      </div>
    </li>
  );
}

export function LessonPage({ id }: { id: string }) {
  const s = useStore();
  const { query } = useRoute();
  const wide = useMedia("(min-width: 1200px)");
  const recallFirst = query.get("felidezes") === "1";
  const [showText, setShowText] = useState(!recallFirst);
  const [said, setSaid] = useState<Set<number>>(new Set());
  const [round, setRound] = useState(0);
  const check = useRef<HTMLDivElement>(null);
  const visual = useRef<HTMLDivElement>(null);
  const sub = subById.get(id);

  // Új napon tiszta lappal indul az önellenőrzés; a státusz megmarad.
  useEffect(() => {
    if (!sub) return;
    update((d) => {
      d.lastLesson = id;
      const x = subState(d, id);
      if (x.opened !== dayKey()) Object.assign(x, { opened: dayKey(), quiz: {}, qa: {} });
    });
  }, [id]);

  if (!sub) return <Page><Title>Nincs ilyen altétel</Title><a className="btn" href={href("tetelek")}>Vissza a tételekhez</a></Page>;

  const st = subState(s, id);
  const { topic, lesson, source } = sub;
  const index = topic.subs.findIndex((x) => x.id === id);
  const prev = topic.subs[index - 1];
  const next = topic.subs[index + 1];
  const cards = cardsBySub.get(id)?.length ?? 0;
  const view: View = !source ? "plain" : !lesson ? "source" : s.settings.view === "both" && !wide ? "plain" : s.settings.view;
  const views: { value: View; label: string }[] = [
    { value: "plain", label: "Egyszerűen" },
    ...(wide ? [{ value: "both" as const, label: "Egymás mellett" }] : []),
    { value: "source", label: "Aldine-szöveg" },
  ];
  const games = gamesFor(id);
  const suggested = lesson ? suggest(lesson, st, said.size) : null;

  return (
    <Page wide>
      <header>
        <p className="text-sm text-muted">
          <a href={href(`tetel/${topic.id}`)} className="font-semibold hover:text-accent">{topic.id} <Rich inline html={topic.shortTitleH} /></a>
        </p>
        <h1 className="mt-1 max-w-[30ch] font-serif text-2xl font-semibold leading-tight sm:text-3xl">{sub.id} <Rich inline html={sub.titleH} /></h1>
        {lesson && <Rich inline html={lesson.question} className="mt-3 block max-w-[60ch] text-lg text-muted" />}
        <p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted">
          <span className="inline-flex items-center gap-1.5"><StatusIcon status={st.status} size={16} /> {STATUS[st.status].label}</span>
          {lesson && <span className="inline-flex items-center gap-1.5"><Clock size={16} /> {lesson.minutes} perc</span>}
          <span>{index + 1}. a {topic.subs.length} altételből</span>
        </p>
        {showText && (
          <div className="mt-4 flex flex-wrap gap-2">
            {lesson && <CopyMarkdown label="Lecke másolása" getText={() => lessonMarkdown(sub)} />}
            {source && <CopyMarkdown label="Aldine-szöveg másolása" getText={() => aldineMarkdown(sub)} />}
          </div>
        )}
      </header>

      {showText ? (
        <>
          {lesson && <Pretest lesson={lesson} />}
          <Foundations ids={[sub.id]} />
          <div className="sticky top-0 z-10 -mx-4 mt-8 flex flex-wrap items-center justify-between gap-3 border-b border-line bg-bg px-4 py-2.5 sm:-mx-8 sm:px-8">
            {source && lesson ? (
              <Segmented label="Nézet" value={view} options={views} onChange={(v) => update((d) => { d.settings.view = v; })} />
            ) : (
              <span className="text-sm text-muted">{lesson ? (content.meta.hasSource ? "" : "Az Aldine-szöveg csak a saját gépen épített változatban olvasható.") : "Ehhez az altételhez még csak az Aldine-szöveg van meg."}</span>
            )}
            <div className="flex flex-wrap gap-1">
              <button type="button" className="btn btn-quiet" onClick={() => visual.current?.scrollIntoView({ block: "start" })}>Ugrás az ábrákhoz</button>
              {lesson && <button type="button" className="btn btn-quiet hidden sm:inline-flex" onClick={() => check.current?.scrollIntoView({ block: "start" })}>Ugrás az önellenőrzéshez</button>}
            </div>
          </div>
          {view === "both" && <div ref={visual} className="mt-7 scroll-mt-32"><Visualizations id={sub.id} key={sub.id} /></div>}
          <div className={cx("mt-7 min-w-0", view === "both" && "grid grid-cols-2 items-start gap-12", view === "plain" && lesson && "grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]")}>
            {lesson && view !== "source" && <Explanation lesson={lesson} />}
            {source && view === "both" && (
              <div tabIndex={0} aria-label="Az Aldine-dokumentum szövege" className="sticky top-20 max-h-[calc(100dvh-6.5rem)] overflow-y-auto rounded-lg border border-line bg-surface px-7 py-6">
                <Official html={source} />
              </div>
            )}
            {source && view === "source" && <div className="max-w-[72ch]"><Official html={source} /></div>}
            {view !== "both" && <div ref={visual} className="min-w-0 scroll-mt-32"><Visualizations id={sub.id} key={sub.id} className={view === "source" ? "mt-8" : undefined} /></div>}
          </div>
          {sub.abbr.length > 0 && <Abbreviations ids={sub.abbr} />}
        </>
      ) : (
        <div className="mt-6 flex max-w-[72ch] flex-wrap items-center justify-between gap-3 rounded-lg bg-sunken px-5 py-4">
          <p>Visszakérdezés: előbb idézd fel, a szöveget csak utána nyisd meg.</p>
          <button type="button" className="btn" onClick={() => setShowText(true)}>Szöveg megnyitása</button>
        </div>
      )}

      {lesson && (
        <div ref={check} key={round} className="max-w-3xl scroll-mt-20">
          {games.length > 0 && (
            <Section title="Próbáld ki">
              <ul className="border-t border-line">
                {games.map((g) => (
                  <li key={g.id} className="border-b border-line">
                    <a href={href(`jatekok/${g.id}`)} className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-3">
                      <span className="min-w-0"><span className="block font-semibold group-hover:text-accent">{g.title}</span><span className="block text-sm text-muted">{g.kind}</span></span>
                      <ArrowRight size={17} className="text-accent" />
                    </a>
                  </li>
                ))}
              </ul>
            </Section>
          )}
          <Recall lesson={lesson} said={said} setSaid={setSaid} />

          <Section title="Ezt szokták összekeverni">
            <ul className="grid max-w-[72ch] gap-5">
              {lesson.pitfalls.map((p, i) => (
                <li key={i} className="grid gap-1.5">
                  <p className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-2 text-muted"><X size={18} className="mt-1 text-red" aria-label="Tévedés" /><Rich inline html={p.wrong} /></p>
                  <p className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-2"><Check size={18} className="mt-1 text-green" aria-label="Helyesen" /><Rich inline html={p.right} /></p>
                </li>
              ))}
            </ul>
          </Section>

          <Section title="Gyors ellenőrzés">
            <div className="grid gap-9">
              {lesson.quiz.map((q, i) => (
                <QuizItem key={i} n={i + 1} quiz={q} given={st.quiz?.[i]} onAnswer={(ok) => update((d) => { (subState(d, id).quiz ??= {})[i] = ok; })} />
              ))}
            </div>
          </Section>

          <Section title="Ezt kérdezheti a bizottság" aside="Válaszolj hangosan, aztán nézd meg a mintát">
            <ol className="border-t border-line">
              {lesson.questions.map((q, i) => (
                <OpenQuestion key={i} q={q} grade={st.qa?.[i]} onGrade={(g) => update((d) => { (subState(d, id).qa ??= {})[i] = g; })} />
              ))}
            </ol>
          </Section>

          <Section title="Mennyire tudod?">
            <p className="mb-4 max-w-[68ch] text-muted">
              {suggested ? <>Az önellenőrzésed alapján: <b className={STATUS[suggested].text}>{STATUS[suggested].label.toLowerCase()}</b>. </> : "Válaszolj legalább három kérdésre, és javaslatot is kapsz. "}
              A gyenge altétel másnap, a bizonytalan két nap, a biztos négy nap múlva jön vissza a Ma oldalon.
            </p>
            <StatusPicker value={st.status} onChange={(v) => setSubStatus(id, v)} />
            <div className="mt-8 flex flex-wrap gap-2 border-t border-line pt-6">
              {next && <a className="btn btn-main" href={href(`lecke/${next.id}`)}>Következő: {next.id} <ArrowRight size={17} /></a>}
              {cards > 0 && <a className="btn" href={href(`kartyak?altetel=${id}`)}><Layers size={17} /> Kártyák ehhez ({cards})</a>}
              <button type="button" className="btn" onClick={() => { setSaid(new Set()); setRound((r) => r + 1); update((d) => { Object.assign(subState(d, id), { quiz: {}, qa: {} }); }); check.current?.scrollIntoView(); }}><RotateCcw size={17} /> Önellenőrzés újra</button>
              {prev && <a className="btn btn-quiet" href={href(`lecke/${prev.id}`)}><ArrowLeft size={17} /> {prev.id}</a>}
            </div>
            {lesson.related.length > 0 && (
              <p className="mt-6 text-sm text-muted">
                Kapcsolódik: {lesson.related.map((r, i) => <span key={r}>{i > 0 && ", "}<a className="font-semibold text-ink underline decoration-line underline-offset-4 hover:decoration-accent" href={href(`lecke/${r}`)}>{r} {subById.get(r)?.title}</a></span>)}
              </p>
            )}
          </Section>
        </div>
      )}
    </Page>
  );
}
