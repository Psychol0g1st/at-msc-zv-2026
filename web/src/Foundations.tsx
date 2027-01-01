import { CopyMarkdown } from "./CopyMarkdown";
import { content, subById, type Foundation } from "./lib/content";
import { markdown } from "./lib/markdown";
import { href } from "./lib/router";
import { Rich } from "./ui";

export function FoundationDetails({ foundation, selected = false, inGlossary = false }: { foundation: Foundation; selected?: boolean; inGlossary?: boolean }) {
  return (
    <details open={selected} data-foundation={foundation.id} className="min-w-0 border-b border-line py-3 [overflow-wrap:anywhere]">
      <summary className="cursor-pointer hover:text-accent"><span className="font-semibold">{foundation.term}</span><span className="ml-2 text-sm font-normal text-muted">{foundation.short}</span></summary>
      <Rich html={foundation.explain} className="mt-3" />
      <p className="mt-3 font-semibold">Példa</p>
      <Rich html={foundation.example} className="mt-1" />
      {inGlossary && <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-muted">
        <span>Kapcsolódó leckék:</span>
        {foundation.subs.map((id) => <a key={id} className="font-semibold text-accent hover:underline" title={subById.get(id)?.title} aria-label={`${id} ${subById.get(id)?.title ?? ""}`} href={href(`lecke/${id}`)}>{id}</a>)}
      </div>}
      <div className="mt-3 flex flex-wrap gap-2">
        {!inGlossary && <a className="btn" href={href(`fogalmak/alapok/${foundation.id}`)}>Megnyitás a fogalomtárban</a>}
        <CopyMarkdown label="Magyarázat és példa másolása" getText={() => [`# ${foundation.term}`, markdown(foundation.explain), `## Példa\n\n${markdown(foundation.example)}`].join("\n\n")} />
      </div>
    </details>
  );
}

export function Foundations({ ids }: { ids: string[] }) {
  const uniqueIds = [...new Set(ids)];
  const relevant = content.foundations.filter((foundation) => foundation.subs.some((id) => uniqueIds.includes(id)));
  if (!relevant.length) return null;
  return (
    <details data-foundations-panel className="mt-6 min-w-0 max-w-[74ch] rounded-md border border-line p-4">
      <summary className="cursor-pointer font-serif text-lg font-semibold">Alapok ({relevant.length})</summary>
      <p className="mt-2 max-w-[64ch] text-sm text-muted">Ha régen találkoztál ezekkel a fogalmakkal, itt külön átismételheted őket. Nem részei a tétel kidolgozásának.</p>
      {uniqueIds.map((id) => {
        const group = relevant.filter((foundation) => uniqueIds.find((candidate) => foundation.subs.includes(candidate)) === id);
        if (!group.length) return null;
        return <section key={id} className="mt-4 min-w-0"><h3 className="font-semibold">{id} {subById.get(id)?.title}</h3>{group.map((foundation) => <FoundationDetails key={foundation.id} foundation={foundation} />)}</section>;
      })}
    </details>
  );
}
