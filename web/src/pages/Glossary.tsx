import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { content } from "../lib/content";
import { href } from "../lib/router";
import { fold, strip } from "../lib/util";
import { Page, Rich, Title } from "../ui";

type Entry = { term: string; def: string; where: string; to: string; official: boolean; key: string; hay: string };

const entries: Entry[] = content.topics.flatMap((t) => {
  const make = (term: string, def: string, where: string, to: string, official: boolean): Entry => {
    const key = strip(term);
    return { term, def, where, to, official, key, hay: fold(`${key} ${strip(def)}`) };
  };
  return [
    ...t.subs.flatMap((s) => (s.lesson?.terms ?? []).map((x) => make(x.term, x.meaning, `${s.id} ${s.title}`, `lecke/${s.id}`, false))),
    ...t.glossary.flatMap((g) => g.items.map((x) => make(x.term.replace(/:\s*$/, ""), x.def, `${t.id} Aldine, ${strip(g.group)}`, `tetel/${t.id}`, true))),
  ];
}).sort((a, b) => a.key.localeCompare(b.key, "hu"));

export function Glossary() {
  const [q, setQ] = useState("");
  const [topic, setTopic] = useState("");
  const hits = useMemo(() => {
    const needle = fold(q.trim());
    const inTopic = entries.filter((e) => !topic || e.where.startsWith(topic));
    if (!needle) return inTopic;
    const rank = (e: Entry) => (fold(e.key).startsWith(needle) ? 0 : fold(e.key).includes(needle) ? 1 : 2);
    return inTopic.filter((e) => e.hay.includes(needle)).sort((a, b) => rank(a) - rank(b));
  }, [q, topic]);
  return (
    <Page>
      <Title lead="Minden fogalom egy helyen. A talpas betűs magyarázat az Aldine-dokumentumból való, a többi a leckékből.">Fogalomtár</Title>
      <div className="flex flex-wrap gap-2">
        <label className="relative block w-full max-w-md">
          <Search size={17} className="absolute left-3 top-3 text-muted" />
          <input type="search" className="field w-full pl-9" placeholder="Fogalom vagy részlet, ékezet nélkül is" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <select className="field" aria-label="Tétel" value={topic} onChange={(e) => setTopic(e.target.value)}>
          <option value="">Minden tétel</option>
          {content.topics.map((t) => <option key={t.id} value={t.id}>{t.id} {t.shortTitle}</option>)}
        </select>
      </div>
      <p className="mt-3 text-sm text-muted">{hits.length} fogalom{hits.length > 150 && ", az első 150 látszik"}</p>
      <dl className="mt-4 border-t border-line">
        {hits.slice(0, 150).map((e, i) => (
          <div key={i} className="grid gap-x-8 gap-y-1 border-b border-line py-3 md:grid-cols-[16rem_minmax(0,1fr)]">
            <dt className="font-semibold leading-snug">
              <Rich inline html={e.term} />
              <a href={href(e.to)} className="mt-0.5 block text-sm font-normal text-muted hover:text-accent">{e.where}</a>
            </dt>
            <dd className={e.official ? "font-serif text-[1rem]" : undefined}><Rich html={e.def} /></dd>
          </div>
        ))}
      </dl>
    </Page>
  );
}
