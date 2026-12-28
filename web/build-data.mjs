// data/** -> web/src/generated/content.json (felület) és build/cards.json (Anki).
//   node build-data.mjs            az Aldine-szöveggel együtt, ha van data/source/aldine.json
//   node build-data.mjs --public   az Aldine-szöveg nélkül (publikus oldal)
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { marked } from "marked";
import YAML from "yaml";
import { esc, marker, unknown } from "./abbr.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const isPublic = process.argv.includes("--public");
const json = (p) => JSON.parse(readFileSync(join(root, p), "utf8"));
const yaml = (p) => (existsSync(join(root, p)) ? YAML.parse(readFileSync(join(root, p), "utf8")) : null);

marked.use({ gfm: true, breaks: true });

// A képleteket és a kódot a Markdown elől elrejtjük, utána tesszük vissza.
function render(src, inline, math) {
  if (src == null) return "";
  const held = [];
  const hold = (html) => `\uE000${held.push(html) - 1}\uE001`;
  let s = String(src).trim().replace(/```[\s\S]*?```|`[^`\n]*`/g, (c) => {
    if (!c.startsWith("```")) return hold(`<code>${esc(c.slice(1, -1))}</code>`);
    const body = c.replace(/^```[^\n]*\n?/, "").replace(/\n?\s*```$/, "");
    return `\n\n${hold(`<pre><code>${esc(body)}</code></pre>`)}\n\n`;
  });
  s = s.replace(/[ \t]*\\\[([\s\S]+?)\\\]/g, (_, t) => (inline ? hold(math(t, true)) : `\n\n${hold(math(t, true))}\n\n`));
  s = s.replace(/\\\(([\s\S]+?)\\\)/g, (_, t) => hold(math(t, false)));
  let out = inline ? marked.parseInline(s) : marked.parse(s);
  out = out.replace(/<p>\s*\uE000(\d+)\uE001\s*<\/p>/g, (m, i) => (/^<(div|pre)/.test(held[i]) ? held[i] : m));
  out = out.replace(/<table>/g, '<div class="tbl"><table>').replace(/<\/table>/g, "</table></div>");
  return out.replace(/\uE000(\d+)\uE001/g, (_, i) => held[i]).trim();
}
const webMath = (t, d) => (d ? `<div class="mm">${esc(t.trim())}</div>` : `<span class="m">${esc(t.trim())}</span>`);
const ankiMath = (t, d) => (d ? `\\[${esc(t.trim())}\\]` : `\\(${esc(t.trim())}\\)`);
const B = (s) => render(s, false, webMath);
const I = (s) => render(s, true, webMath);

// Rövidítések: walk() minden szövegben megjelöli őket, a megadott helyhez tartozó jelentéssel.
const abbrs = yaml("data/abbreviations.yaml") ?? [];
const ignore = new Set(readFileSync(join(root, "data/_abbr_ignore.txt"), "utf8").split(/\s+/)); // nevek, kiemelések, ügyfélnevek
const { mark, seen, unresolved } = marker(abbrs, ignore);
const allHtml = [];
function walk(x, places, found, skip = []) {
  if (typeof x === "string") {
    const out = mark(x, places, found);
    allHtml.push(out);
    return out;
  }
  if (Array.isArray(x)) return x.map((y) => walk(y, places, found, skip));
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, skip.includes(k) ? v : walk(v, places, found, skip)]));
  return x;
}
const label = (s, places) => walk(esc(s), places); // címek: sima szövegből jelölt HTML

const base = json("data/topics.json");
const sourcePath = "data/source/aldine.json";
const source = !isPublic && existsSync(join(root, sourcePath)) ? json(sourcePath) : null;
const missing = [];
const cards = [];

function lessonOut(l) {
  return {
    question: I(l.question),
    minutes: l.minutes,
    pretest: { q: B(l.pretest.q), a: B(l.pretest.a) },
    plain: B(l.plain),
    example: { title: I(l.example.title), body: B(l.example.body) },
    terms: l.terms.map((x) => ({ term: I(x.term), meaning: I(x.meaning) })),
    sayIt: l.say_it.map(I),
    pitfalls: l.pitfalls.map((x) => ({ wrong: I(x.wrong), right: I(x.right) })),
    questions: l.questions.map((x) => ({ level: x.level, q: I(x.q), a: B(x.a) })),
    quiz: l.quiz.map((x) => ({ q: I(x.q), options: x.options.map((o) => I(o)), correct: x.correct, why: B(x.why) })),
    related: l.related ?? [],
  };
}

const topics = base.topics.map((t) => {
  const L = yaml(`data/lessons/${t.id}.yaml`);
  if (!L) missing.push(t.id);
  const lessons = new Map((L?.subtopics ?? []).map((s) => [s.id, s]));
  const src = source?.topics?.[t.id];
  const at = [t.id];
  for (const c of yaml(`data/cards/${t.id}.yaml`)?.cards ?? []) cards.push({ topic: t.id, ...c });
  return {
    id: t.id,
    part: t.part,
    shortTitle: t.shortTitle,
    shortTitleH: label(t.shortTitle, at),
    titleH: label(t.title, at),
    plannedDay: t.plannedDay,
    bigPicture: walk(B(L?.big_picture), at),
    outline: (L?.oral_outline ?? []).map((o) => ({ min: o.min, say: walk(I(o.say), at) })),
    glossary: walk(src?.glossary ?? [], at),
    subs: t.subtopics.map((s) => {
      const title = s.title.replace(/ -- /g, " – ");
      const places = [s.id, t.id];
      const found = new Set();
      const html = src?.subtopics?.[s.id]?.html;
      return {
        id: s.id,
        title,
        titleH: label(title, places),
        source: html ? walk(html, places, found) : null,
        lesson: lessons.has(s.id) ? walk(lessonOut(lessons.get(s.id)), places, found, ["related"]) : null,
        abbr: [...found].sort((a, b) => String(abbrs[a].term).localeCompare(String(abbrs[b].term), "hu")),
      };
    }),
  };
});

const gameFiles = existsSync(join(root, "data/games")) ? readdirSync(join(root, "data/games")).filter((f) => f.endsWith(".yaml")).sort() : [];
const gameData = gameFiles.map((f) => yaml(`data/games/${f}`) ?? {});
const gamePlaces = (g) => [...g.subs, g.subs[0].split(".")[0]];
const games = {
  sort: gameData.flatMap((d) => d.sort ?? []).map((g) => ({
    id: g.id, title: g.title, subs: g.subs, options: g.options.map(String),
    ...walk({
      titleH: esc(g.title), question: I(g.question), optionsH: g.options.map((o) => esc(String(o))),
      items: g.items.map((x) => ({ text: B(x.text), answer: g.options.indexOf(x.answer), why: B(x.why) })),
    }, gamePlaces(g)),
  })),
  order: gameData.flatMap((d) => d.order ?? []).map((g) => ({
    id: g.id, title: g.title, subs: g.subs,
    ...walk({ titleH: esc(g.title), question: I(g.question), steps: g.steps.map((s) => I(s)), why: B(g.why) }, gamePlaces(g)),
  })),
};

const cardOut = (c, f) => ({
  id: c.id, topic: c.topic, sub: c.sub, type: c.type, tier: c.tier, difficulty: c.difficulty,
  front: f(c.front), back: f(c.back), explain: c.explain ? f(c.explain) : "", example: c.example ? f(c.example) : "",
});

const feynman = Object.fromEntries(
  Object.entries(json("data/feynman.json")).map(([k, v]) => [k, walk({ checklist: v.checklist.map(I), traps: v.traps.map(I) }, [k])]),
);
const matrices = json("data/matrices.json").matrices.map((m) => ({
  ...m,
  ...walk({ title: esc(m.title), columns: m.columns.map(esc), rows: m.rows.map((r) => r.map(esc)) }, m.topics),
}));
const webCards = cards.map((c) => walk(cardOut(c, B), [c.id, c.sub, c.topic], undefined, ["id", "topic", "sub", "type"]));
const plan = json("data/plan.json").days.map((d) => ({ ...d, tasks: d.tasks.map((x) => label(x, [])) }));
const notePlaces = ([first]) => (first ? [first, first.split(/[.-]/)[0].toUpperCase()] : []);
const abbr = abbrs.map((x, i) => {
  const subs = topics.flatMap((t) => t.subs).filter((s) => s.abbr.includes(i)).map((s) => s.id);
  return { term: String(x.term), full: x.full, hu: x.hu ?? "", note: x.note, noteH: mark(esc(x.note), notePlaces(x.in ?? subs), undefined, i), subs, in: x.in };
});
const content = {
  meta: { examDate: base.examDate, builtAt: new Date().toISOString(), hasSource: !!source },
  topics,
  cards: webCards,
  feynman,
  games,
  matrices,
  plan,
  abbr,
};
mkdirSync(join(here, "src/generated"), { recursive: true });
writeFileSync(join(here, "src/generated/content.json"), JSON.stringify(content));

const subTitle = new Map(topics.flatMap((t) => t.subs.map((s) => [s.id, s.title])));
const anki = {
  topicNames: Object.fromEntries(topics.map((t) => [t.id, t.shortTitle])),
  cards: cards.map((c) => ({ ...cardOut(c, (s) => render(s, false, ankiMath)), tags: c.tags ?? [], subtitle: subTitle.get(c.sub) ?? "" })),
};
mkdirSync(join(root, "build"), { recursive: true });
writeFileSync(join(root, "build/cards.json"), JSON.stringify(anki, null, 1));

const lessonCount = topics.flatMap((t) => t.subs).filter((s) => s.lesson).length;
console.log(`${topics.length} tétel, ${lessonCount} lecke, ${cards.length} kártya, ${games.sort.length + games.order.length} kérdéses játék, Aldine-szöveg: ${source ? "igen" : "nem"}`);
const left = [...unknown(allHtml, ignore)].sort((a, b) => b[1] - a[1]);
console.log(`${abbrs.length} rövidítés, ${seen.reduce((a, b) => a + b, 0)} előfordulás megjelölve`);
for (const [i, n] of seen.entries()) if (!n && !isPublic) console.log(`  nem fordul elő: ${abbrs[i].term} (${abbrs[i].full})`);
for (const [k, n] of unresolved) console.log(`  nincs ide illő jelentés: ${k} (${n})`);
if (left.length) console.log(`  magyarázat nélkül: ${left.map(([k, n]) => `${k} (${n})`).join(", ")}`);
if (missing.length) {
  console.log(`Hiányzó lecke: ${missing.join(" ")}`);
  if (isPublic) process.exit(1);
}
