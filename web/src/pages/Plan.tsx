import { content, topicById } from "../lib/content";
import { topicsIn } from "../lib/progress";
import { href } from "../lib/router";
import { update, useStore } from "../lib/state";
import { cx, dayKey, fmtDate } from "../lib/util";
import { Page, Rich, Section, Title } from "../ui";

const PHASE = { 1: "Áttekintés, első felidézés, új kártyák", 2: "Mélyítés és a gyenge pontok", 3: "Főpróba" } as Record<number, string>;

export function Plan() {
  const s = useStore();
  const today = dayKey();
  return (
    <Page>
      <Title lead="Naponta egy elméleti és egy gyakorlati tétel. Január 4. után már nem jön új kártya, csak ismétlés és felelet.">Ütemterv</Title>
      {[1, 2, 3].map((p) => (
        <Section key={p} title={PHASE[p]} className={p === 1 ? "mt-0" : undefined}>
          <ol className="border-t border-line">
            {content.plan.filter((d) => d.phase === p).map((d) => {
              const done = !!s.doneDays[d.date];
              const now = d.date === today;
              return (
                <li key={d.date} className={cx("grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-3 border-b border-line py-4 md:grid-cols-[1.75rem_9rem_minmax(0,1fr)]", now && "-mx-3 rounded-md bg-tint px-3")}>
                  <input type="checkbox" aria-label={`${d.day}. nap kész`} className="mt-1 size-4.5 accent-accent" checked={done} onChange={() => update((x) => { x.doneDays[d.date] = !done; })} />
                  <p className="text-sm md:pt-0.5">
                    <span className="font-semibold">{now ? "Ma, " : ""}{fmtDate(d.date)}</span>
                    <span className="text-muted md:block"> {d.label.toLowerCase()}</span>
                  </p>
                  <div className={cx("col-start-2 md:col-start-3", done && "text-muted")}>
                    <p className="font-semibold">{d.focus}</p>
                    <ul className="mt-1 grid gap-0.5 text-sm">
                      {d.tasks.map((t, i) => <li key={i}><Rich inline html={t} /></li>)}
                    </ul>
                    <p className="mt-2 flex flex-wrap gap-x-4 text-sm">
                      {topicsIn(d.focus).map((id) => <a key={id} href={href(`tetel/${id}`)} className="font-semibold text-accent hover:underline">{id} <Rich inline html={topicById.get(id)?.shortTitleH ?? ""} /></a>)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </Section>
      ))}
    </Page>
  );
}
