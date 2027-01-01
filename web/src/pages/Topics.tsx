import { Layers, Mic } from "lucide-react";
import { cardsBySub, cardsByTopic, content, topicById } from "../lib/content";
import { counts } from "../lib/progress";
import { CopyMarkdown } from "../CopyMarkdown";
import { Foundations } from "../Foundations";
import { lessonMarkdown, markdown } from "../lib/markdown";
import { href } from "../lib/router";
import { subState, topicState, update, useStore } from "../lib/state";
import { fmtDate } from "../lib/util";
import { Page, Rich, Section, StatusIcon, SubStrip, Title } from "../ui";

export function Topics() {
  const s = useStore();
  return (
    <Page>
      <Title lead="Nyiss meg egy tételt, és haladj az altételeken sorban. Minden altételhez tartozik lecke, önellenőrzés és kártya.">Tételek</Title>
      {(["Elméleti", "Gyakorlati"] as const).map((part, i) => (
        <Section key={part} title={i ? "II. rész, gyakorlati háttér" : "I. rész, elméleti háttér"} className={i ? undefined : "mt-0"}>
          <ul className="border-t border-line">
            {content.topics.filter((t) => t.part === part).map((t) => {
              const c = counts(s, t.id);
              const minutes = t.subs.reduce((a, x) => a + (x.lesson?.minutes ?? 0), 0);
              const oral = topicState(s, t.id).oralScore;
              return (
                <li key={t.id} className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-3 border-b border-line py-4 md:grid-cols-[2.75rem_minmax(0,1fr)_16rem] md:items-center">
                  <span className="font-serif text-xl font-semibold">{t.id}</span>
                  <a href={href(`tetel/${t.id}`)} className="group min-w-0">
                    <span className="block font-semibold group-hover:text-accent"><Rich inline html={t.shortTitleH} /></span>
                    <span className="block text-sm text-muted">
                      {t.subs.length} altétel, {minutes} perc, {cardsByTopic.get(t.id)?.length ?? 0} kártya. Terv: {fmtDate(t.plannedDay)}{oral != null && `. Utolsó felelet: ${oral} / 16`}
                    </span>
                  </a>
                  <div className="col-start-2 mt-1 md:col-start-3 md:mt-0">
                    <SubStrip topic={t} state={s} />
                    <span className="text-xs text-muted">{c.green} / {t.subs.length} biztos</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </Section>
      ))}
    </Page>
  );
}

export function TopicPage({ id }: { id: string }) {
  const s = useStore();
  const t = topicById.get(id);
  if (!t) return <Page><Title>Nincs ilyen tétel</Title><a className="btn" href={href("tetelek")}>Vissza a tételekhez</a></Page>;
  const ts = topicState(s, id);
  let clock = 0;
  return (
    <Page>
      <header className="mb-8">
        <h1 className="font-serif text-2xl font-semibold leading-tight sm:text-3xl">{t.id}. <Rich inline html={t.shortTitleH} /></h1>
        <details className="mt-3 text-sm text-muted">
          <summary className="w-fit font-semibold hover:text-ink">A tétel hivatalos szövege</summary>
          <p className="mt-2 max-w-[75ch] font-serif"><Rich inline html={t.titleH} /></p>
        </details>
      </header>

      {t.bigPicture && <Rich html={t.bigPicture} className="max-w-[68ch] text-lg" />}
      <div className="mt-6 flex flex-wrap gap-2">
        <a className="btn btn-main" href={href(`lecke/${(t.subs.find((x) => subState(s, x.id).status === "unseen") ?? t.subs[0]).id}`)}>Leckék megkezdése</a>
        <a className="btn" href={href(`kartyak?tetel=${t.id}`)}><Layers size={17} /> Kártyák ({cardsByTopic.get(t.id)?.length ?? 0})</a>
        <a className="btn" href={href(`felelet/${t.id}`)}><Mic size={17} /> Próbafelelet</a>
        <CopyMarkdown label="A tétel leckéinek másolása" getText={() => [`# ${t.id} ${markdown(t.shortTitleH)}`, markdown(t.bigPicture), ...t.subs.filter((x) => x.lesson).map((x) => lessonMarkdown(x, true))].filter(Boolean).join("\n\n")} />
      </div>

      <Foundations key={t.id} ids={t.subs.map((sub) => sub.id)} />

      <Section title="Altételek">
        <ol className="border-t border-line">
          {t.subs.map((x) => (
            <li key={x.id} className="border-b border-line">
              <a href={href(`lecke/${x.id}`)} className="group grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-start gap-3 py-3.5">
                <StatusIcon status={subState(s, x.id).status} className="mt-1" />
                <span className="min-w-0">
                  <span className="block font-semibold group-hover:text-accent">{x.id} <Rich inline html={x.titleH} /></span>
                  {x.lesson && <Rich inline html={x.lesson.question} className="block text-sm text-muted" />}
                </span>
                <span className="whitespace-nowrap pt-0.5 text-right text-sm text-muted">
                  {x.lesson ? `${x.lesson.minutes} perc` : "készül"}
                  <span className="hidden sm:block">{cardsBySub.get(x.id)?.length ?? 0} kártya</span>
                </span>
              </a>
            </li>
          ))}
        </ol>
      </Section>

      {t.outline.length > 0 && (
        <Section title="A tízperces felelet váza" aside="Előbb mondd el fejből, utána nézd meg">
          <details>
            <summary className="btn w-fit">Váz megnyitása</summary>
            <ol className="mt-5 max-w-[72ch]">
              {t.outline.map((o, i) => {
                const from = clock;
                clock += o.min;
                return (
                  <li key={i} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-3 border-l-2 border-line py-2 pl-4">
                    <span className="text-sm tabular-nums text-muted">{String(from).replace(".", ",")}–{String(clock).replace(".", ",")}. perc</span>
                    <Rich inline html={o.say} />
                  </li>
                );
              })}
            </ol>
            <CopyMarkdown label="Vázlat másolása" getText={() => [`# ${t.id} ${markdown(t.shortTitleH)} – feleletvázlat`, t.outline.map((o, i) => `${i + 1}. (${String(o.min).replace(".", ",")} perc) ${markdown(o.say)}`).join("\n")].join("\n\n")} className="mt-4" />
          </details>
        </Section>
      )}

      <Section title="Saját jegyzet">
        <textarea
          defaultValue={ts.notes}
          onBlur={(e) => { const v = e.target.value; if (v !== ts.notes) update((d) => { topicState(d, id).notes = v; }); }}
          aria-label={`Jegyzet a(z) ${t.id} tételhez`}
          placeholder="Ami nem megy, amit meg kell kérdezni"
          className="field min-h-28 w-full max-w-[72ch] resize-y text-base"
        />
      </Section>
    </Page>
  );
}
