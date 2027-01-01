import { content, type Card, type Sub } from "./content";

const blocks = (...parts: string[]) => parts.map((p) => p.trim()).filter(Boolean).join("\n\n");
const heading = (s: string) => s.replace(/[\\`*_\[\]$<>]/g, "\\$&");
const inlineMath = (tex: string) => `$${tex.trim()}$`;
const displayMath = (tex: string) => `\n\n$$\n${tex.trim()}\n$$\n\n`;
const fence = (s: string, min: number) => "`".repeat(Math.max(min, ...[...s.matchAll(/`+/g)].map((m) => m[0].length + 1)));
const indent = (s: string, by: number) => s.replace(/\n(?=.)/g, `\n${" ".repeat(by)}`);
const bullets = (lines: string[]) => lines.map((s) => `- ${indent(s, 2)}`).join("\n");

// A webes adatból dolgozik, a KaTeX előtti TeX-szel, nem a böngészőben látható képlet másolatával.
export function markdown(html: string): string {
  const root = new DOMParser().parseFromString(html, "text/html").body;
  const literals: string[] = [];
  const literal = (s: string) => `\uE000${literals.push(s) - 1}\uE001`;
  function inside(e: Element) { return Array.from(e.childNodes, node).join(""); }
  function node(n: Node): string {
    if (n.nodeType === Node.TEXT_NODE) {
      return (n.textContent ?? "").replace(/\s+/g, " ").replace(/[\\`*_\[\]$<>]/g, "\\$&");
    }
    if (!(n instanceof Element)) return "";
    const e = n;
    if (e.matches("span.m")) return inlineMath(e.textContent ?? "");
    if (e.matches("div.mm")) return `\n\n${literal(displayMath(e.textContent ?? "").trim())}\n\n`;
    switch (e.localName) {
      case "svg": case "script": case "style": return "";
      case "figure": return `\n\n${inside(e).trim() || "*Ábra: az eredeti anyagban.*"}\n\n`;
      case "figcaption": return `*${inside(e).trim()}*`;
      case "pre": {
        const s = (e.textContent ?? "").replace(/\n$/, "");
        const f = fence(s, 3);
        return `\n\n${literal(`${f}\n${s}\n${f}`)}\n\n`;
      }
      case "code": {
        const s = e.textContent ?? "";
        const f = fence(s, 1);
        return /(^[ `]|[ `]$)/.test(s) ? `${f} ${s} ${f}` : `${f}${s}${f}`;
      }
      case "strong": case "b": case "em": case "i": {
        const s = inside(e);
        const mark = e.matches("strong,b") ? "**" : "*";
        return s.replace(/^(\s*)(\S[\s\S]*?)(\s*)$/, `$1${mark}$2${mark}$3`);
      }
      case "br": return "  \n";
      case "a": return inside(e); // Az oldal hivatkozásai helyi útvonalak lehetnek.
      case "p": case "div": case "section": return `\n\n${inside(e).trim()}\n\n`;
      case "h1": case "h2": case "h3": case "h4": case "h5": case "h6":
        return `\n\n### ${inside(e).trim()}\n\n`;
      case "ol": case "ul": {
        const ordered = e.matches("ol:not(.lbl)");
        const start = Number(e.getAttribute("start") ?? "1");
        const lines = Array.from(e.children).filter((li) => li.matches("li")).map((li, i) => {
          const prefix = ordered ? `${start + i}. ` : "- ";
          return prefix + indent(inside(li).trim(), prefix.length);
        });
        return `\n\n${lines.join("\n")}\n\n`;
      }
      case "table": {
        const rows = Array.from(e.querySelectorAll(":scope > tr, :scope > :is(thead,tbody,tfoot) > tr"));
        if (!rows.length) return "";
        const grid = rows.map((r) => Array.from(r.children, (c) => inside(c).trim().replace(/\|/g, "\\|").replace(/\s*\n\s*/g, "<br>")));
        const width = Math.max(...grid.map((cells) => cells.length));
        const row = (cells: string[]) => `| ${Array.from({ length: width }, (_, i) => cells[i] ?? "").join(" | ")} |`;
        const head = rows[0].querySelector("th") ? grid.shift()! : [];
        return `\n\n${[row(head), row(Array<string>(width).fill("---")), ...grid.map(row)].join("\n")}\n\n`;
      }
      default: return inside(e);
    }
  }
  // A generált HTML behúzásai nem jelentést hordozó szóközök.
  return inside(root).trim().replace(/\n[ \t]+\n/g, "\n\n").replace(/\n{3,}/g, "\n\n")
    .replace(/^([ \t]*(?:[-*+] |\d+\. )?)\uE000(\d+)\uE001/gm, (_, prefix, i) => prefix + indent(literals[i], prefix.length))
    .replace(/\uE000(\d+)\uE001/g, (_, i) => literals[i]);
}

export const answerMarkdown = (q: string, a: string) => blocks(`**Kérdés:** ${markdown(q)}`, "**Válasz**", markdown(a));

export function cardMarkdown(card: Card, withQuestion: boolean) {
  return blocks(
    ...(withQuestion ? [`**Kérdés:** ${markdown(card.front)}`, "**Válasz**"] : []),
    markdown(card.back), card.explain ? blocks("**Magyarázat**", markdown(card.explain)) : "",
    card.example ? blocks("**Példa**", markdown(card.example)) : "",
  );
}

export function lessonMarkdown(sub: Sub, nested = false) {
  const l = sub.lesson;
  if (!l) return "";
  const abbr = sub.abbr.map((i) => content.abbr[i]);
  const h = nested ? "##" : "#";
  const section = (title: string, ...parts: string[]) => blocks(`${h}# ${title}`, ...parts);
  return blocks(
    `${h} ${sub.id} ${heading(sub.title)}`, markdown(l.question),
    section("Egyszerű magyarázat", markdown(l.plain)),
    section("Példa", `**${markdown(l.example.title)}**`, markdown(l.example.body)),
    section("Fogalmak", bullets(l.terms.map((t) => `${markdown(t.term)}: ${markdown(t.meaning)}`))),
    ...(abbr.length ? [section("Rövidítések", bullets(abbr.map((a) => `**${heading(a.term)}**: ${heading(a.full)}${a.hu ? ` (${heading(a.hu)})` : ""}. ${heading(a.note)}`)))] : []),
    section("Bevezető kérdés", answerMarkdown(l.pretest.q, l.pretest.a)),
    section("Amit a vizsgán érdemes elmondani", bullets(l.sayIt.map(markdown))),
    section("Gyakori tévedések", bullets(l.pitfalls.map((p) => `**Tévedés:** ${markdown(p.wrong)}\n\n**Helyesen:** ${markdown(p.right)}`))),
    section("Vizsgakérdések", ...l.questions.map((q) => answerMarkdown(q.q, q.a))),
    section("Önellenőrzés", ...l.quiz.map((q) => blocks(`**Kérdés:** ${markdown(q.q)}`, bullets(q.options.map(markdown)), `**Helyes válasz:** ${markdown(q.options[q.correct])}`, markdown(q.why)))),
  );
}

export const aldineMarkdown = (sub: Sub) => blocks(`# ${sub.id} ${heading(sub.title)}`, "*Aldine-szöveg*", markdown(sub.source ?? ""));
