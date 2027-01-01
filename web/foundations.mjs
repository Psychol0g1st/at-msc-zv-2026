const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const escapeHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escapeAttr = (s) => escapeHtml(String(s)).replace(/"/g, "&quot;");
const skippedTags = new Set(["a", "button", "label", "summary", "abbr", "code", "math", "svg", "pre", "script", "style"]);
const voidTags = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);

/** Mark the first occurrence of each applicable concept in an HTML fragment. */
export function foundationMarker(items) {
  return (html, subIds) => {
    if (!html || !subIds?.length) return html;
    const scope = new Set(subIds);
    const forms = [];
    for (const item of items) {
      if (!item.subs?.some((id) => scope.has(id))) continue;
      for (const form of new Set([item.term, ...(item.forms ?? [])])) {
        if (form) forms.push({ text: escapeHtml(String(form)), id: item.id });
      }
    }
    forms.sort((a, b) => b.text.length - a.text.length);
    if (!forms.length) return html;
    const re = new RegExp(`(?<![\\p{L}\\p{M}\\p{N}_])(?:${forms.map((f) => escapeRegExp(f.text)).join("|")})(?![\\p{L}\\p{M}\\p{N}_])`, "giu");
    const seen = new Set();
    const stack = [];
    // Quoted attributes may contain >; comments and entities must remain intact.
    const tokens = /<!--[\s\S]*?(?:-->|$)|<![^>]*>|<\/?[a-zA-Z][^"'>]*(?:"[^"]*"[^"'>]*|'[^']*'[^"'>]*)*>|(?:&(?:#\d+|#x[\da-f]+|[a-z][\da-z]+);|[^<&])+|[<&]/gi;
    return html.replace(tokens, (token) => {
      if (token.startsWith("<")) {
        const tag = token.match(/^<(\/?)\s*([a-z][\w:-]*)\b/i);
        if (!tag) return token;
        const name = tag[2].toLowerCase();
        if (tag[1]) {
          const i = stack.findLastIndex((entry) => entry.name === name);
          if (i !== -1) stack.splice(i);
        } else if (!voidTags.has(name) && !/\/\s*>$/.test(token)) {
          const skip = skippedTags.has(name) || /\b(?:data-found|data-ab|tabindex|contenteditable)\s*(?:=|(?=\s|\/?>))/i.test(token) || /\bclass\s*=\s*["'][^"']*\b(?:m|mm|katex)\b/i.test(token);
          stack.push({ name, skip });
        }
        return token;
      }
      if (stack.some((entry) => entry.skip)) return token;
      const entities = [...token.matchAll(/&(?:#\d+|#x[\da-f]+|[a-z][\da-z]+);/gi)];
      return token.replace(re, (match, offset) => {
        if (entities.some((entity) => (offset > entity.index && offset < entity.index + entity[0].length) || (offset + match.length > entity.index && offset + match.length < entity.index + entity[0].length))) return match;
        const form = forms.find((f) => new RegExp(`^(?:${escapeRegExp(f.text)})$`, "iu").test(match));
        if (!form || seen.has(form.id)) return match;
        seen.add(form.id);
        return `<span data-found="${escapeAttr(form.id)}" role="button" aria-haspopup="dialog" tabindex="0">${match}</span>`;
      });
    });
  };
}
