import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { content, subById } from "../lib/content";
import { go, href } from "../lib/router";
import { esc, fold, strip } from "../lib/util";
import { Page, Rich, Segmented, Title } from "../ui";

type Kind = "abbr" | "lesson" | "official";
type Entry = { term: string; def: string; kind: Kind; key: string; hay: string; topics: string[]; links: { to: string; label: string }[] };

const make = (e: Omit<Entry, "key" | "hay">): Entry => {
  const key = strip(e.term);
  return { ...e, key, hay: fold(`${key} ${strip(e.def)}`) };
};

const entries: Entry[] = [
  ...content.abbr.map((a) => make({
    term: esc(a.term),
    def: `<p><b>${esc(a.full)}</b>${a.hu ? `, ${esc(a.hu)}` : ""}</p><p>${a.noteH}</p>`,
    kind: "abbr",
    topics: [...new Set([...a.subs, ...(a.in ?? [])].map((x) => x.split(/[.-]/)[0].toUpperCase()))],
    links: a.subs.map((x) => ({ to: `lecke/${x}`, label: x })),
  })),
  ...content.topics.flatMap((t) => [
    ...t.subs.flatMap((s) => (s.lesson?.terms ?? []).map((x) => make({ term: x.term, def: x.meaning, kind: "lesson", topics: [t.id], links: [{ to: `lecke/${s.id}`, label: `${s.id} ${s.title}` }] }))),
    ...t.glossary.flatMap((g) => g.items.map((x) => make({ term: x.term.replace(/:\s*$/, ""), def: x.def, kind: "official", topics: [t.id], links: [{ to: `tetel/${t.id}`, label: `${t.id} Aldine, ${strip(g.group)}` }] }))),
  ]),
].sort((a, b) => a.key.localeCompare(b.key, "hu"));

const MAX_LINKS = 6;

export function Glossary({ only }: { only: boolean }) {
  const [q, setQ] = useState("");
  const [topic, setTopic] = useState("");
  const pool = useMemo(() => entries.filter((e) => (!only || e.kind === "abbr") && (!topic || e.topics.includes(topic))), [only, topic]);
  const hits = useMemo(() => {
    const needle = fold(q.trim());
    if (!needle) return pool;
    const rank = (e: Entry) => { const k = fold(e.key); return k === needle ? 0 : k.startsWith(needle) ? 1 : k.includes(needle) ? 2 : 3; };
    return pool.filter((e) => e.hay.includes(needle)).sort((a, b) => rank(a) - rank(b));
  }, [q, pool]);
  return (
    <Page>
      <Title lead={`Fogalmak és rövidítések egy helyen.${content.meta.hasSource ? " A talpas betűs magyarázat az Aldine-dokumentumból való." : ""}`}>Fogalomtár</Title>
      <div className="flex flex-wrap gap-2">
        <Segmented label="Mit mutasson?" value={only ? "abbr" : "all"} onChange={(v) => go(v === "abbr" ? "fogalmak/roviditesek" : "fogalmak")} options={[{ value: "all", label: "Minden" }, { value: "abbr", label: `Rövidítések (${content.abbr.length})` }]} />
        <label className="relative block w-full max-w-sm">
          <Search size={17} className="absolute left-3 top-3 text-muted" />
          <input type="search" className="field w-full pl-9" placeholder={only ? "Rövidítés vagy jelentés" : "Fogalom vagy részlet, ékezet nélkül is"} value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <select className="field" aria-label="Tétel" value={topic} onChange={(e) => setTopic(e.target.value)}>
          <option value="">Minden tétel</option>
          {content.topics.map((t) => <option key={t.id} value={t.id}>{t.id} {t.shortTitle}</option>)}
        </select>
      </div>
      <p className="mt-3 text-sm text-muted">{hits.length} {only ? "rövidítés" : "találat"}{hits.length > 150 && !only && ", az első 150 látszik"}</p>
      <dl className="mt-4 border-t border-line">
        {hits.slice(0, only ? undefined : 150).map((e, i) => (
          <div key={i} className="grid gap-x-8 gap-y-1 border-b border-line py-3 md:grid-cols-[16rem_minmax(0,1fr)]">
            <dt className="font-semibold leading-snug">
              <Rich inline html={e.term} />
              <span className="mt-0.5 block text-sm font-normal text-muted">
                {e.links.slice(0, MAX_LINKS).map((l, n) => <span key={l.to}>{n > 0 && ", "}<a href={href(l.to)} title={e.kind === "abbr" ? subById.get(l.label)?.title : undefined} className="hover:text-accent">{l.label}</a></span>)}
                {e.links.length > MAX_LINKS && ` és még ${e.links.length - MAX_LINKS} lecke`}
              </span>
            </dt>
            <dd className={e.kind === "official" ? "font-serif text-[1rem]" : undefined}><Rich html={e.def} /></dd>
          </div>
        ))}
      </dl>
    </Page>
  );
}
