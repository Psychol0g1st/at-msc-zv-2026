import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { content, EXAM, subById, topicById } from "../lib/content";
import { counts, dueSubs, nextLesson, planToday } from "../lib/progress";
import { href } from "../lib/router";
import { inDeck, isDue, newQuota } from "../lib/srs";
import { topicState, useStore } from "../lib/state";
import { dayDiff } from "../lib/util";
import { PomodoroStart } from "../Pomodoro";
import { Page, Rich, Section, StatusIcon, SubStrip } from "../ui";

function Task({ to, title, detail, action }: { to: string; title: ReactNode; detail: ReactNode; action: string }) {
  return (
    <li>
      <a href={href(to)} className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-line py-4">
        <span className="min-w-0">
          <span className="block font-semibold group-hover:text-accent">{title}</span>
          <span className="block text-sm text-muted">{detail}</span>
        </span>
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent">
          {action} <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
        </span>
      </a>
    </li>
  );
}

export function Today() {
  const s = useStore();
  const days = dayDiff(Date.now(), EXAM);
  const plan = planToday();
  const next = nextLesson(s);
  const last = s.lastLesson ? subById.get(s.lastLesson) : undefined;
  const lastOpen = last && topicState(s, last.topic.id).subtopics.find((x) => x.id === last.id)?.status === "unseen" ? last : undefined;
  const lesson = lastOpen ?? next;
  const due = content.cards.filter((c) => isDue(s, c)).length;
  const quota = newQuota(s);
  const back = dueSubs(s);
  const c = counts(s);
  const seen = Object.keys(s.cardStates).length;
  const deckSize = content.cards.filter(inDeck(s)).length;
  const weakest = [...s.topics].sort((a, b) => a.recallAttempts - b.recallAttempts || (a.oralScore ?? 0) - (b.oralScore ?? 0));
  // Felelni abból érdemes, aminek már legalább a felén túl vagy.
  const oral = weakest.find((t) => t.subtopics.filter((x) => x.status !== "unseen").length * 2 >= t.subtopics.length);
  const load = [due > 0 && `${due} ismétlés`, quota.today > 0 && `${quota.today} új kártya`].filter(Boolean).join(" és ");

  return (
    <Page>
      <header className="mb-10">
        <h1 className="font-serif text-2xl font-semibold leading-tight sm:text-3xl">
          {days > 0 ? <><span className="marker">{days} nap</span> van a záróvizsgáig</> : days === 0 ? "Ma van a záróvizsga" : "A záróvizsga lezárult"}
        </h1>
        <p className="mt-2 text-muted">
          2027. január 13., szerda 8:00.{plan && <> Ma az ütemterv {plan.day}. napja: <a href={href("terv")} className="font-semibold text-ink underline decoration-line underline-offset-4 hover:decoration-accent">{plan.focus}</a>.</>}
        </p>
        <PomodoroStart className="mt-5 lg:hidden" />
      </header>

      <Section title="Mai teendők" className="mt-0">
        <ol className="border-t border-line">
          {lesson && (
            <Task to={`lecke/${lesson.id}`} title={<>{lesson.id} <Rich inline html={lesson.titleH} /></>} action={lastOpen ? "Folytatás" : "Lecke"} detail={`${lastOpen ? "Itt hagytad abba" : "A következő új lecke"}${lesson.lesson ? `, körülbelül ${lesson.lesson.minutes} perc` : ""}`} />
          )}
          <Task to="kartyak" title={load || "A mai kártyák készen vannak"} action="Kártyák" detail={quota.left > 0 ? `Napi ${quota.perDay} új kártyával január 4-ig végigérsz a paklin` : "Minden kártyát láttál már, innentől csak ismétlés jön"} />
          {back[0] && (
            <Task to={`lecke/${back[0].sub.id}?felidezes=1`} title={`${back.length} altétel vár visszakérdezésre`} action="Visszakérdezés" detail={<span className="inline-flex items-center gap-1.5"><StatusIcon status={back[0].st.status} size={15} /> Elsőként: {back[0].sub.id} <Rich inline html={back[0].sub.titleH} /></span>} />
          )}
          {oral && <Task to={`felelet/${oral.id}`} title={<>Próbafelelet: {oral.id} <Rich inline html={topicById.get(oral.id)?.shortTitleH ?? ""} /></>} action="Felelet" detail={oral.oralScore == null ? "Ebből még nem feleltél" : `Legutóbb ${oral.oralScore} / 16 pont`} />}
        </ol>
      </Section>

      <Section title="Hol tartasz" aside={<>{c.green} biztos, {c.amber} bizonytalan, {c.red} gyenge, {c.unseen} új altétel</>}>
        <div className="grid gap-x-10 gap-y-1 md:grid-cols-2">
          {content.topics.map((t) => (
            <div key={t.id} className="grid grid-cols-[2.25rem_minmax(0,1fr)] items-center gap-x-2 py-1.5">
              <a href={href(`tetel/${t.id}`)} className="row-span-2 font-serif text-lg font-semibold hover:text-accent">{t.id}</a>
              <a href={href(`tetel/${t.id}`)} className="truncate text-sm hover:text-accent"><Rich inline html={t.shortTitleH} /></a>
              <SubStrip topic={t} state={s} />
            </div>
          ))}
        </div>
        <p className="mt-5 text-sm text-muted">
          Egy csík egy altétel. Akkor színeződik, ha a lecke végén felidézted és értékelted. Kártyák: {seen} látott, {deckSize} a mostani pakliban.
        </p>
      </Section>
    </Page>
  );
}
