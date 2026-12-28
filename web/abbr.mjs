// Rövidítések megjelölése a kész HTML-ben: <abbr data-ab="sorszám">MFA</abbr>. A magyarázat a data/abbreviations.yaml-ban van.
export const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Ezekbe nem nyúlunk: kód, ábra, képlet, és maguk a címkék.
const SKIP = String.raw`<(pre|code|svg)\b[\s\S]*?</\1>|<span class="m">[\s\S]*?</span>|<div class="mm">[\s\S]*?</div>|<[^>]+>`;

export function marker(items, ignore) {
  const byForm = new Map();
  items.forEach((x, i) => {
    for (const f of (x.forms ?? [x.term]).map((y) => esc(String(y)))) byForm.set(f, [...(byForm.get(f) ?? []), { i, in: x.in }]);
  });
  const forms = [...byForm.keys()].sort((a, b) => b.length - a.length).map(reEsc).join("|");
  const re = new RegExp(`${SKIP}|(?<![\\p{L}\\d])(${forms || "(?!)"})(?![\\p{L}\\d])`, "gu");
  const seen = items.map(() => 0);
  const unresolved = new Map();

  /** places: a legszűkebbtől a legtágabbig, pl. ["e2-014", "E2.5", "E2"]. */
  function sense(form, places) {
    const all = byForm.get(form);
    if (all.length === 1 && !all[0].in) return all[0].i;
    for (const p of places) {
      const hit = all.find((s) => s.in?.includes(p));
      if (hit) return hit.i;
    }
    const rest = all.find((s) => !s.in);
    if (rest) return rest.i;
    // Tételszintű szöveg (vázlat, tételcím), de a jelentés altételhez van kötve: csak akkor jó, ha egyértelmű.
    const topic = places.at(-1);
    const inside = topic ? all.filter((s) => s.in?.some((x) => x.startsWith(`${topic}.`) || x.startsWith(`${topic.toLowerCase()}-`))) : [];
    if (places.length === 1 && inside.length === 1) return inside[0].i;
    if (ignore.has(form)) return null;
    const key = `${form} @ ${places.join(" ")}`;
    unresolved.set(key, (unresolved.get(key) ?? 0) + 1);
    return null;
  }

  /** found: ebbe a halmazba kerülnek a talált sorszámok; self: ezt a tételt nem jelöljük (a saját magyarázatában). */
  function mark(html, places, found, self) {
    if (!html) return html;
    return html.replace(re, (m, _tag, form) => {
      if (!form) return m;
      const i = sense(form, places);
      if (i === null || i === self) return m;
      seen[i]++;
      found?.add(i);
      return `<abbr data-ab="${i}">${m}</abbr>`;
    });
  }
  return { mark, seen, unresolved };
}

/** Nagybetűs szavak, amelyek se a szótárban, se a kihagyottak között nincsenek. */
export function unknown(htmls, ignore) {
  const out = new Map();
  const strip = new RegExp(`<abbr[^>]*>[^<]*</abbr>|&(?:amp|lt|gt|quot);|${SKIP}`, "g");
  for (const h of htmls) {
    for (const m of h.replace(strip, " ").matchAll(/(?<![\p{L}\d])[A-ZÁÉÍÓÖŐÚÜŰ][A-ZÁÉÍÓÖŐÚÜŰ\d]+(?![\p{L}\d])/gu)) {
      if (!ignore.has(m[0]) && !/^[IVXLC]+$|^[A-Z]\d+$/.test(m[0])) out.set(m[0], (out.get(m[0]) ?? 0) + 1);
    }
  }
  return out;
}
