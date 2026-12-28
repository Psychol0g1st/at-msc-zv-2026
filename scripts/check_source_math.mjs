#!/usr/bin/env node
// Parse every formula of data/source/aldine.json with KaTeX (throwOnError).
// Usage: node scripts/check_source_math.mjs <path/to/node_modules/katex> [aldine.json]
//   e.g. npm install --prefix /tmp/conv katex
//        node scripts/check_source_math.mjs /tmp/conv/node_modules/katex
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const [katexDir, jsonArg] = process.argv.slice(2);
if (!katexDir) {
  console.error("usage: node scripts/check_source_math.mjs <path/to/node_modules/katex> [aldine.json]");
  process.exit(2);
}
const katex = createRequire(import.meta.url)(path.resolve(katexDir));
const jsonPath = jsonArg ?? path.join(path.dirname(fileURLToPath(import.meta.url)), "../data/source/aldine.json");
const data = JSON.parse(readFileSync(jsonPath, "utf8"));

const fields = [];
for (const [topicId, topic] of Object.entries(data.topics)) {
  fields.push([`${topicId} intro`, topic.intro]);
  for (const [subId, sub] of Object.entries(topic.subtopics)) fields.push([subId, sub.html]);
  for (const group of topic.glossary) {
    fields.push([`${topicId} glossary`, group.group]);
    for (const item of group.items) fields.push([`${topicId} glossary`, item.term], [`${topicId} glossary`, item.def]);
  }
}

const unescapeHtml = (s) => s.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
let inline = 0;
let display = 0;
const errors = [];
const warnings = {};
for (const [where, markup] of fields) {
  for (const match of markup.matchAll(/<span class="m">([\s\S]*?)<\/span>|<div class="mm">([\s\S]*?)<\/div>/g)) {
    const displayMode = match[2] !== undefined;
    const tex = unescapeHtml(match[1] ?? match[2]);
    displayMode ? display++ : inline++;
    try {
      katex.renderToString(tex, {
        throwOnError: true,
        displayMode,
        strict: (code) => {
          warnings[code] = (warnings[code] ?? 0) + 1;
          return "ignore";
        },
      });
    } catch (error) {
      errors.push(`${where}: ${error.message} :: ${tex}`);
    }
  }
}
console.log(`formulas: ${inline + display} (inline ${inline}, display ${display}), KaTeX errors: ${errors.length}`);
console.log(`non-fatal strict warnings: ${JSON.stringify(warnings)}`);
for (const error of errors) console.log(error);
process.exit(errors.length || inline + display === 0 ? 1 : 0);
