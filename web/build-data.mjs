// data/** -> web/src/generated/content.json (felület) és build/cards.json (Anki).
//   node build-data.mjs            az Aldine-szöveggel együtt, ha van data/source/aldine.json
//   node build-data.mjs --public   az Aldine-szöveg nélkül (publikus oldal)
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { marked } from "marked";
import YAML from "yaml";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const isPublic = process.argv.includes("--public");
const json = (p) => JSON.parse(readFileSync(join(root, p), "utf8"));
const yaml = (p) => (existsSync(join(root, p)) ? YAML.parse(readFileSync(join(root, p), "utf8")) : null);
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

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
  for (const c of yaml(`data/cards/${t.id}.yaml`)?.cards ?? []) cards.push({ topic: t.id, ...c });
  return {
    id: t.id,
    part: t.part,
    shortTitle: t.shortTitle,
    title: t.title,
    plannedDay: t.plannedDay,
    bigPicture: B(L?.big_picture),
    outline: (L?.oral_outline ?? []).map((o) => ({ min: o.min, say: I(o.say) })),
    glossary: src?.glossary ?? [],
    subs: t.subtopics.map((s) => ({
      id: s.id,
      title: s.title.replace(/ -- /g, " – "),
      source: src?.subtopics?.[s.id]?.html ?? null,
      lesson: lessons.has(s.id) ? lessonOut(lessons.get(s.id)) : null,
    })),
  };
});

const gameFiles = existsSync(join(root, "data/games")) ? readdirSync(join(root, "data/games")).filter((f) => f.endsWith(".yaml")).sort() : [];
const gameData = gameFiles.map((f) => yaml(`data/games/${f}`) ?? {});
const games = {
  sort: gameData.flatMap((d) => d.sort ?? []).map((g) => ({
    id: g.id, title: g.title, subs: g.subs, question: I(g.question), options: g.options.map(String),
    items: g.items.map((x) => ({ text: B(x.text), answer: g.options.indexOf(x.answer), why: B(x.why) })),
  })),
  order: gameData.flatMap((d) => d.order ?? []).map((g) => ({
    id: g.id, title: g.title, subs: g.subs, question: I(g.question), steps: g.steps.map((s) => I(s)), why: B(g.why),
  })),
};

const cardOut = (c, f) => ({
  id: c.id, topic: c.topic, sub: c.sub, type: c.type, tier: c.tier, difficulty: c.difficulty,
  front: f(c.front), back: f(c.back), explain: c.explain ? f(c.explain) : "", example: c.example ? f(c.example) : "",
});

const feynman = Object.fromEntries(
  Object.entries(json("data/feynman.json")).map(([k, v]) => [k, { checklist: v.checklist.map(I), traps: v.traps.map(I) }]),
);
const content = {
  meta: { examDate: base.examDate, builtAt: new Date().toISOString(), hasSource: !!source },
  topics,
  cards: cards.map((c) => cardOut(c, B)),
  feynman,
  games,
  matrices: json("data/matrices.json").matrices,
  plan: json("data/plan.json").days,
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
if (missing.length) {
  console.log(`Hiányzó lecke: ${missing.join(" ")}`);
  if (isPublic) process.exit(1);
}
