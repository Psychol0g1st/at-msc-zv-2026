#!/usr/bin/env python3
"""Convert sources/aldine_main.tex to data/source/aldine.json.

Usage (from anywhere):
  python3 scripts/convert_aldine.py
      Convert and run the structure, text-loss and HTML checks (stdlib only).
      Exit code 1 if a check fails.
  uv run --with pymupdf python3 scripts/convert_aldine.py --figures
      Re-extract the figures from sources/aldine_main.pdf into
      data/source/figures/N.svg (needs pdftocairo), then convert.
  node scripts/check_source_math.mjs <path/to/node_modules/katex>
      Check that every formula in the JSON parses with KaTeX.

HTML written into the JSON:
  <span class="m">TEX</span> inline math, <div class="mm">TEX</div> display math,
  <section class="box [key]">, <div class="tbl"><table>, <figure class="fig">,
  <ol|ul class="lbl"> with <span class="lbl"> for lists with custom labels.
"""

import datetime
import hashlib
import html
import json
import re
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TEX_PATH = ROOT / "sources" / "aldine_main.tex"
PDF_PATH = ROOT / "sources" / "aldine_main.pdf"
TOPICS_PATH = ROOT / "data" / "topics.json"
OUTPUT_PATH = ROOT / "data" / "source" / "aldine.json"
FIGURE_DIR = ROOT / "data" / "source" / "figures"

# (PDF page, search window in points) per tikzpicture, in source order.
FIGURE_CROPS = [
    (7, (55, 88, 197, 190)),
    (17, (110, 368, 485, 468)),
    (24, (57, 475, 245, 585)),
    (27, (150, 692, 480, 786)),
    (36, (120, 115, 480, 230)),
    (38, (355, 572, 537, 708)),
    (47, (140, 50, 470, 158)),
    (79, (57, 85, 545, 197)),
    (101, (57, 620, 545, 770)),
]

NBSP, THIN_NBSP, EM_SPACE = "\u00a0", "\u202f", "\u2003"
TEXT_SYMBOLS = {
    "dots": "…", "ldots": "…", "quad": EM_SPACE, "qquad": EM_SPACE * 2,
    " ": " ", "\n": " ", ",": THIN_NBSP, ";": " ", "!": "", "-": "", "@": "",
    "%": "%", "&": "&amp;", "_": "_", "#": "#", "$": "$", "{": "{", "}": "}",
}
IGNORED_DECLARATIONS = {
    "centering", "small", "footnotesize", "noindent", "medskip", "smallskip",
    "hfill", "newpage", "vfill",
}
STYLE_TAGS = {"textbf": "b", "emph": "i", "textit": "i"}
LIGATURES = [("---", "—"), ("--", "–"), (",,", "„"), ("``", "“"), ("''", "”")]
BOX_DEFAULT_TITLES = {"tetelbox": "Tétel", "fontos": "Vizsgán kiemelendő"}


def strip_comments(tex):
    """Remove TeX comments but keep every newline, so line numbers survive."""
    return "\n".join(re.sub(r"(?<!\\)((?:\\\\)*)%.*", r"\1", line) for line in tex.split("\n"))


def collapse_spaces(text):
    return re.sub(r"[ \t\r\n]+", " ", text).strip()


class LatexConverter:
    """Recursive-descent converter for the LaTeX subset used by aldine_main.tex.

    Unknown commands and environments raise, so nothing is dropped silently.
    """

    def __init__(self, src, figures):
        self.src = src
        self.figures = figures
        self.figure_starts = [m.start() for m in re.finditer(r"\\begin\{tikzpicture\}", src)]

    def fail(self, i, message):
        raise ValueError(f"line {self.src.count(chr(10), 0, i) + 1}: {message}")

    # ---------- low-level readers ----------

    def skip_space(self, i):
        while i < len(self.src) and self.src[i] in " \t\r\n":
            i += 1
        return i

    def math_end(self, i):
        """Index of the `$` closing inline math that starts after position i."""
        depth = 0
        while i < len(self.src):
            c = self.src[i]
            if c == "\\":
                i += 2
                continue
            if c == "{":
                depth += 1
            elif c == "}":
                depth -= 1
            elif c == "$" and depth == 0:
                return i
            i += 1
        self.fail(i - 1, "unclosed math")

    def delimited(self, i, opener, closer):
        """Return (start, end, next) of the balanced group opening at src[i]."""
        if self.src[i] != opener:
            self.fail(i, f"expected {opener}")
        depth, j = 0, i + 1
        while j < len(self.src):
            c = self.src[j]
            if c == "\\":
                j += 2
                continue
            if c == "$":
                j = self.math_end(j + 1) + 1
                continue
            if c == closer and depth == 0:
                return i + 1, j, j + 1
            if c == "{":
                depth += 1
            elif c == "}":
                depth -= 1
            j += 1
        self.fail(i, f"unclosed {opener}")

    def braced(self, i):
        return self.delimited(self.skip_space(i), "{", "}")

    def optional(self, i):
        j = self.skip_space(i)
        if j < len(self.src) and self.src[j] == "[":
            return self.delimited(j, "[", "]")
        return None

    def command_at(self, i):
        m = re.compile(r"\\([a-zA-Z]+\*?|.)", re.S).match(self.src, i)
        return (m.group(1), m.end()) if m else (None, i)

    def env_end(self, i, name):
        """Return (start of \\end{name}, position after it) for a non-nested env."""
        end_tag = "\\end{%s}" % name
        j = self.src.find(end_tag, i)
        if j < 0:
            self.fail(i, f"missing {end_tag}")
        return j, j + len(end_tag)

    # ---------- inline ----------

    def inline(self, start, end, literal=False):
        out, i = [], start
        while i < end:
            piece, i = self.inline_token(i, literal)
            out.append(piece)
        return "".join(out)

    def inline_token(self, i, literal=False):
        src = self.src
        c = src[i]
        if c == "$":
            j = self.math_end(i + 1)
            return '<span class="m">%s</span>' % self.tex_escape(src[i + 1:j]), j + 1
        if c == "~":
            return NBSP, i + 1
        if c == "{":
            a, b, nxt = self.delimited(i, "{", "}")
            return self.inline(a, b, literal), nxt
        if c == "}":
            self.fail(i, "unbalanced }")
        if c == "\\":
            return self.inline_command(i, literal)
        if not literal:
            for tex, char in LIGATURES:
                if src.startswith(tex, i):
                    return char, i + len(tex)
        return html.escape(c, quote=False), i + 1

    def inline_command(self, i, literal):
        name, j = self.command_at(i)
        if name in TEXT_SYMBOLS:
            return TEXT_SYMBOLS[name], j
        if name == "\\":
            m = re.compile(r"\[\d+(\.\d+)?(pt|em|ex|mm|cm)\]").match(self.src, j)
            return "<br>", m.end() if m else j
        if name in IGNORED_DECLARATIONS:
            return "", j
        if name in STYLE_TAGS:
            a, b, j = self.braced(j)
            tag = STYLE_TAGS[name]
            return f"<{tag}>{self.inline(a, b, literal)}</{tag}>", j
        if name == "texttt":
            a, b, j = self.braced(j)
            return f"<code>{self.inline(a, b, True)}</code>", j
        if name == "angol":
            a, b, j = self.braced(j)
            return f'<i class="en">({self.inline(a, b)})</i>', j
        if name == "footnote":
            a, b, j = self.braced(j)
            return f" ({self.inline(a, b)})", j
        if name in ("hspace", "hspace*"):
            a, b, j = self.braced(j)
            m = re.fullmatch(r"([\d.]+)em", self.src[a:b])
            if not m:
                self.fail(i, "unsupported \\hspace length")
            return NBSP * round(float(m.group(1)) * 8 / 3), j
        if name in ("vspace", "vspace*"):
            _, _, j = self.braced(j)
            return "", j
        self.fail(i, f"unsupported command \\{name}")

    @staticmethod
    def tex_escape(tex):
        return html.escape(collapse_spaces(tex), quote=False)

    # ---------- blocks ----------

    def blocks(self, i, end, stop_at_item=False):
        """Parse [i, end) into [("p", inline html) | ("block", html)].

        Stops early at \\end{...} and, inside lists, at the next \\item.
        """
        src, out, buf = self.src, [], []

        def flush():
            text = collapse_spaces("".join(buf))
            text = re.sub(r"^(<br>\s*)+|(\s*<br>)+$", "", text)
            if text:
                out.append(("p", text))
            buf.clear()

        def add_block(markup):
            flush()
            if markup:
                out.append(("block", markup))

        while i < end:
            blank = re.compile(r"\n[ \t]*\n\s*").match(src, i)
            if blank:
                flush()
                i = blank.end()
                continue
            name, j = self.command_at(i) if src[i] == "\\" else (None, i)
            if name == "end" or (stop_at_item and name == "item"):
                break
            if name == "begin":
                markup, i = self.environment(i)
                add_block(markup)
            elif name == "[":
                k = src.index("\\]", j)
                add_block('<div class="mm">%s</div>' % self.tex_escape(src[j:k]))
                i = k + 2
            elif name == "paragraph":
                a, b, i = self.braced(j)
                add_block("<h4>%s</h4>" % collapse_spaces(self.inline(a, b)))
            elif name in ("par", "newpage"):
                flush()
                i = j
            else:
                piece, i = self.inline_token(i)
                buf.append(piece)
        flush()
        return out, i

    @staticmethod
    def flow(blocks):
        return "".join(f"<p>{h}</p>" if kind == "p" else h for kind, h in blocks)

    @staticmethod
    def compact(blocks):
        """Like flow, but a leading paragraph stays bare (for li, dd, definitions)."""
        if blocks and blocks[0][0] == "p":
            return blocks[0][1] + LatexConverter.flow(blocks[1:])
        return LatexConverter.flow(blocks)

    def expect_end(self, i, env):
        tag = "\\end{%s}" % env
        i = self.skip_space(i)
        if not self.src.startswith(tag, i):
            self.fail(i, f"expected {tag}")
        return i + len(tag)

    def environment(self, i):
        a, b, j = self.braced(self.command_at(i)[1])
        env = self.src[a:b]
        if env == "tikzpicture":
            _, after = self.env_end(j, env)
            number = self.figure_starts.index(i) + 1
            return f'<figure class="fig">{self.figures[number]}</figure>', after
        if env == "align*":
            k, after = self.env_end(j, env)
            body = "\\begin{aligned} %s \\end{aligned}" % self.src[j:k]
            return '<div class="mm">%s</div>' % self.tex_escape(body), after
        if env in ("tabular", "tabularx"):
            if env == "tabularx":
                _, _, j = self.braced(j)
            _, _, j = self.braced(j)
            k, after = self.env_end(j, env)
            return self.table(j, k), after
        if env in ("itemize", "enumerate"):
            return self.item_list(env, j)
        if env in ("description", "fogalomlista"):
            items, j = self.description_items(env, j)
            markup = "".join(f"<dt>{t}</dt><dd>{d}</dd>" for t, d in items)
            return f"<dl>{markup}</dl>", j
        if env in BOX_DEFAULT_TITLES:
            title = BOX_DEFAULT_TITLES[env]
            opt = self.optional(j)
            if opt:
                title, j = collapse_spaces(self.inline(opt[0], opt[1])), opt[2]
            body, j = self.blocks(j, len(self.src))
            css = "box key" if env == "fontos" else "box"
            markup = f'<section class="{css}"><h4>{title}</h4>{self.flow(body)}</section>'
            return markup, self.expect_end(j, env)
        if env in ("center", "minipage"):
            if env == "minipage":
                opt = self.optional(j)
                if opt:
                    j = opt[2]
                _, _, j = self.braced(j)
            body, j = self.blocks(j, len(self.src))
            return self.flow(body), self.expect_end(j, env)
        self.fail(i, f"unsupported environment {env}")

    def item_list(self, env, i):
        label_format = None
        opt = self.optional(i)
        if opt:
            option, i = self.src[opt[0]:opt[1]], opt[2]
            if not option.startswith("label="):
                self.fail(i, f"unsupported list option {option}")
            if option != "label=\\arabic*.":
                label_format = option[len("label="):]
        items, number = [], 0
        while True:
            i = self.skip_space(i)
            name, j = self.command_at(i)
            if name != "item":
                break
            label = None
            # A label must touch \item; "\item [text]" would be body text.
            if self.src.startswith("[", j):
                a, b, j = self.delimited(j, "[", "]")
                label = collapse_spaces(self.inline(a, b))
            else:
                number += 1
                if label_format:
                    label = label_format.replace("\\alph*", chr(ord("a") + number - 1)) \
                                        .replace("\\arabic*", str(number))
                    if "\\" in label:
                        self.fail(i, f"unsupported label format {label_format}")
            body, i = self.blocks(j, len(self.src), stop_at_item=True)
            items.append((label, number, self.compact(body)))
        tag = "ol" if env == "enumerate" else "ul"
        if any(label is not None for label, _, _ in items):
            attrs = ' class="lbl" style="list-style:none"'
            default = (lambda n: f"{n}.") if tag == "ol" else (lambda n: "•")
            lis = "".join(
                f'<li><span class="lbl">{default(n) if label is None else label}</span> {body}</li>'
                for label, n, body in items)
        else:
            attrs = ""
            lis = "".join(f"<li>{body}</li>" for _, _, body in items)
        return f"<{tag}{attrs}>{lis}</{tag}>", self.expect_end(i, env)

    def description_items(self, env, i):
        items = []
        while True:
            i = self.skip_space(i)
            name, j = self.command_at(i)
            if name != "item":
                break
            a, b, j = self.delimited(self.skip_space(j), "[", "]")
            body, i = self.blocks(j, len(self.src), stop_at_item=True)
            items.append((collapse_spaces(self.inline(a, b)), self.compact(body)))
        return items, self.expect_end(i, env)

    # ---------- tables ----------

    def split_top_level(self, start, end, separator):
        """Split [start, end) at `separator` outside braces and math."""
        parts, depth, i, last = [], 0, start, start
        while i < end:
            if depth == 0 and self.src.startswith(separator, i):
                parts.append((last, i))
                i = last = i + len(separator)
                continue
            c = self.src[i]
            if c == "\\":
                i += 2
                continue
            if c == "$":
                i = self.math_end(i + 1) + 1
                continue
            depth += {"{": 1, "}": -1}.get(c, 0)
            i += 1
        parts.append((last, end))
        return parts

    def table(self, start, end):
        head, rows = [], []
        for a, b in self.split_top_level(start, end, "\\\\"):
            while True:
                a = self.skip_space(a)
                rule = re.compile(r"\\(toprule|midrule|bottomrule)\b").match(self.src, a)
                if not rule:
                    break
                if rule.group(1) == "midrule":
                    head, rows = head + rows, []
                a = rule.end()
            if a < b and self.src[a:b].strip():
                rows.append(self.split_top_level(a, b, "&"))

        def row_markup(cells, tag):
            out = []
            for a, b in cells:
                a, attrs = self.skip_space(a), ""
                if self.src.startswith("\\multicolumn", a):
                    n0, n1, j = self.braced(a + len("\\multicolumn"))
                    _, _, j = self.braced(j)
                    a, b, _ = self.braced(j)
                    attrs = f' colspan="{self.src[n0:n1]}"'
                out.append(f"<{tag}{attrs}>{collapse_spaces(self.inline(a, b))}</{tag}>")
            return "<tr>%s</tr>" % "".join(out)

        thead = "<thead>%s</thead>" % "".join(row_markup(r, "th") for r in head) if head else ""
        tbody = "<tbody>%s</tbody>" % "".join(row_markup(r, "td") for r in rows)
        return f'<div class="tbl"><table>{thead}{tbody}</table></div>'

    # ---------- document parts ----------

    def fragment(self, start, end):
        body, i = self.blocks(start, end)
        if i < end:
            self.fail(i, "unexpected \\end or \\item")
        return self.flow(body)

    def glossary(self, start, end):
        groups, i = [], start
        while True:
            i = self.skip_space(i)
            if i >= end:
                return groups
            name, j = self.command_at(i)
            if name == "fcsop":
                a, b, i = self.braced(j)
                groups.append({"group": collapse_spaces(self.inline(a, b)), "items": []})
            elif name == "begin":
                a, b, j = self.braced(j)
                if self.src[a:b] != "fogalomlista" or not groups:
                    self.fail(i, "unexpected environment in fogalmak")
                items, i = self.description_items("fogalomlista", j)
                groups[-1]["items"] += [{"term": t, "def": d} for t, d in items]
            else:
                self.fail(i, "unexpected content in fogalmak")


def plain_title(converter, start, end):
    return html.unescape(re.sub(r"<[^>]+>", "", collapse_spaces(converter.inline(start, end))))


def visible_text(markup):
    """Text of an HTML fragment without math and figures."""
    markup = re.sub(r"<figure\b.*?</figure>", " ", markup, flags=re.S)
    markup = re.sub(r'<span class="m">.*?</span>|<div class="mm">.*?</div>', " ", markup, flags=re.S)
    markup = re.sub(r"</?(p|div|section|h4|ul|ol|li|dl|dt|dd|table|thead|tbody|tr|th|td)\b[^>]*>|<br>", " ", markup)
    return html.unescape(re.sub(r"<[^>]+>", "", markup))


def word_count(markup):
    return sum(1 for token in visible_text(markup).split() if any(c.isalnum() for c in token))


def document_structure(src):
    """Topics with their \\section and \\subsection positions and line numbers."""
    headers = [(m.group(1), m.start(), m.end()) for m in
               re.finditer(r"\\(part|section|subsection)(?=\{)|\\end(?=\{document\})", src)]

    def line(pos):
        return src.count("\n", 0, pos) + 1

    topics, part, prefix_number = [], 0, 0
    for index, (kind, start, after) in enumerate(headers):
        if kind == "part":
            part, prefix_number = part + 1, 0
        if kind not in ("section", "subsection"):
            continue
        boundary = ("subsection", "section", "part", None) if kind == "subsection" else ("section", "part", None)
        end = next(s for k, s, _ in headers[index + 1:] if k in boundary)
        entry = {"after": after, "end": end, "lineStart": line(start), "lineEnd": line(end) - 1}
        if kind == "section":
            prefix_number += 1
            entry["id"] = "%s%d" % ("EG"[part - 1], prefix_number)
            entry["subtopics"] = []
            topics.append(entry)
        else:
            entry["id"] = "%s.%d" % (topics[-1]["id"], len(topics[-1]["subtopics"]) + 1)
            topics[-1]["subtopics"].append(entry)
    return topics


def convert(tex_bytes, figures):
    """Return (output dict, {subtopic/intro/glossary key: source TeX}) for the checks."""
    tex = tex_bytes.decode("utf-8")
    src = strip_comments(tex)
    converter = LatexConverter(src, figures)
    if len(converter.figure_starts) != len(FIGURE_CROPS):
        raise ValueError("tikzpicture count changed; update FIGURE_CROPS")
    topics, sources = {}, {}
    for topic in document_structure(src):
        a, b, body_start = converter.braced(topic["after"])
        title = plain_title(converter, a, b)
        first = topic["subtopics"][0]
        intro_end = src.rfind("\\subsection", 0, first["after"])
        intro = converter.fragment(body_start, intro_end)
        sources[topic["id"] + " intro"] = src[body_start:intro_end]
        subtopics, glossary = {}, []
        for sub in topic["subtopics"]:
            sa, sb, start = converter.braced(sub["after"])
            spans = [(start, sub["end"])]
            box = src.find("\\begin{fogalmak}", start, sub["end"])
            if box >= 0:
                box_end, after_box = converter.env_end(box, "fogalmak")
                glossary = converter.glossary(box + len("\\begin{fogalmak}"), box_end)
                sources[topic["id"] + " glossary"] = src[box:after_box]
                spans = [(start, box), (after_box, sub["end"])]
            markup = "".join(converter.fragment(x, y) for x, y in spans)
            subtopics[sub["id"]] = {
                "title": plain_title(converter, sa, sb),
                "lineStart": sub["lineStart"],
                "lineEnd": sub["lineEnd"],
                "words": word_count(markup),
                "html": markup,
            }
            sources[sub["id"]] = src[sa:sb] + "\n\n" + "".join(src[x:y] for x, y in spans)
        topics[topic["id"]] = {
            "title": title,
            "lineStart": topic["lineStart"],
            "lineEnd": topic["lineEnd"],
            "intro": intro,
            "subtopics": subtopics,
            "glossary": glossary,
        }
    meta = {
        "sha256": hashlib.sha256(tex_bytes).hexdigest(),
        "lines": len(tex.splitlines()),
        "generatedAt": datetime.datetime.now().astimezone().isoformat(timespec="seconds"),
    }
    return {"meta": meta, "topics": topics}, sources


# ---------- checks ----------
# The TeX side below is deliberately regex-only, independent of LatexConverter,
# so that a parser bug cannot hide the text it dropped.

# The lookbehind keeps "\\[3pt]" (line break with a length) from opening display math.
TEX_MATH = re.compile(r"(?<!\\)\\\[(.*?)\\\]|\\begin\{align\*\}(.*?)\\end\{align\*\}|(?<!\\)\$(.*?)(?<!\\)\$", re.S)
HTML_MATH = re.compile(r'<span class="m">(.*?)</span>|<div class="mm">(.*?)</div>', re.S)
WORD = re.compile(r"[^\W_]+")


def tex_words_and_math(tex):
    tex = re.sub(r"\\begin\{tikzpicture\}.*?\\end\{tikzpicture\}", " ", tex, flags=re.S)
    math = Counter()
    for m in TEX_MATH.finditer(tex):
        body = next(g for g in m.groups() if g is not None)
        if m.group(2) is not None:
            body = "\\begin{aligned} %s \\end{aligned}" % body
        math[collapse_spaces(body)] += 1
    tex = TEX_MATH.sub(" ", tex)
    spec = r"\{(?:[^{}]|\{[^{}]*\})*\}"
    tex = re.sub(r"\\begin\{tabularx\}%s%s|\\begin\{tabular\}%s" % (spec, spec, spec), " ", tex)
    tex = re.sub(r"\\begin\{minipage\}(\[\w\])?%s" % spec, " ", tex)
    tex = re.sub(r"\\begin\{(?:tetelbox|fontos)\}\[([^\]]*)\]", r" \1 ", tex)
    tex = re.sub(r"\[label=[^\]]*\]", " ", tex)
    tex = re.sub(r"\\(?:hspace\*?|vspace)\{[^}]*\}|\\multicolumn\{[^}]*\}%s" % spec, " ", tex)
    tex = re.sub(r"\\\\\[[\d.]+\w\w\]", " ", tex)
    tex = re.sub(r"\\(?:begin|end)\{[^}]*\}", " ", tex)
    tex = re.sub(r"\\[a-zA-Z]+\*?(?=\{)", "", tex)
    tex = re.sub(r"\\(?:[a-zA-Z]+\*?|.)", " ", tex, flags=re.S)
    return Counter(WORD.findall(tex.replace("{", "").replace("}", ""))), math


def html_words_and_math(markup):
    math = Counter(collapse_spaces(html.unescape(a or b)) for a, b in HTML_MATH.findall(markup))
    return Counter(WORD.findall(visible_text(markup))), math


class BalanceParser(HTMLParser):
    VOID = {"br"}
    BLOCK = {"p", "div", "section", "h4", "ul", "ol", "dl", "table", "figure"}

    def __init__(self):
        super().__init__()
        self.stack, self.errors = [], []

    def handle_starttag(self, tag, attrs):
        if tag in self.BLOCK and "p" in self.stack:
            self.errors.append(f"<{tag}> inside <p>")
        if tag not in self.VOID:
            self.stack.append(tag)

    def handle_endtag(self, tag):
        if not self.stack or self.stack.pop() != tag:
            self.errors.append(f"mismatched </{tag}>")


def html_fields(data):
    for topic_id, topic in data["topics"].items():
        yield topic_id + " title", topic["title"]
        yield topic_id + " intro", topic["intro"]
        for sub_id, sub in topic["subtopics"].items():
            yield sub_id + " title", sub["title"]
            yield sub_id, sub["html"]
        for group in topic["glossary"]:
            yield topic_id + " glossary", group["group"]
            for item in group["items"]:
                yield topic_id + " glossary", item["term"]
                yield topic_id + " glossary", item["def"]


def run_checks(data, sources):
    ok = True
    expected = [(s["id"], s["title"].replace(" -- ", " – "))
                for t in json.loads(TOPICS_PATH.read_text(encoding="utf-8"))["topics"] for s in t["subtopics"]]
    actual = [(sid, s["title"]) for t in data["topics"].values() for sid, s in t["subtopics"].items()]
    mismatches = [(a, e) for a, e in zip(actual, expected) if a != e]
    print(f"(a) subtopics: {len(actual)} (topics.json: {len(expected)}), id/title mismatches: {len(mismatches)}")
    for a, e in mismatches:
        print(f"    got {a} expected {e}")
    ok &= len(actual) == 98 and actual == expected

    leftovers, unbalanced = [], []
    for key, markup in html_fields(data):
        outside = HTML_MATH.sub(" ", re.sub(r"<svg\b.*?</svg>", " ", markup, flags=re.S))
        leftovers += [(key, m.group(0)) for m in re.finditer(r"\\(?:[a-zA-Z]+|.)?|[~$]|--", outside)
                      if not (m.group(0) == "--" and "<code>" in outside)]
        parser = BalanceParser()
        parser.feed(markup)
        parser.close()
        unbalanced += [(key, e) for e in parser.errors + [f"unclosed <{t}>" for t in parser.stack]]
    print(f"(c) LaTeX leftovers outside math: {len(leftovers)} {leftovers[:5]}")
    print(f"(e) HTML balance errors: {len(unbalanced)} {unbalanced[:5]}")
    ok &= not leftovers and not unbalanced

    rendered = {}
    for topic_id, topic in data["topics"].items():
        rendered[topic_id + " intro"] = topic["intro"]
        for sub_id, sub in topic["subtopics"].items():
            rendered[sub_id] = f"<p>{html.escape(sub['title'])}</p>" + sub["html"]
        rendered[topic_id + " glossary"] = "".join(
            f"<p>{g['group']}</p>" + "".join(f"<p>{i['term']}</p><p>{i['def']}</p>" for i in g["items"])
            for g in topic["glossary"])
    total = lost = extra = math_total = math_lost = 0
    worst = (0.0, "-")
    for key, tex in sources.items():
        tex_words, tex_math = tex_words_and_math(tex)
        out_words, out_math = html_words_and_math(rendered[key])
        missing = tex_words - out_words
        ratio = sum(missing.values()) / max(1, sum(tex_words.values()))
        worst = max(worst, (ratio, key))
        total += sum(tex_words.values())
        lost += sum(missing.values())
        extra += sum((out_words - tex_words).values())
        math_total += sum(tex_math.values())
        math_lost += sum((tex_math - out_math).values())
        if missing:
            print(f"    {key}: missing {dict(missing)}")
    print(f"(d) words: {total} in TeX, lost {lost}, extra {extra}, worst segment {worst[1]} "
          f"{worst[0]:.3%}; formulas: {math_total}, lost {math_lost}; segments: {len(sources)}")
    ok &= worst[0] < 0.005 and math_lost == 0

    groups = sum(len(t["glossary"]) for t in data["topics"].values())
    items = sum(len(g["items"]) for t in data["topics"].values() for g in t["glossary"])
    print(f"    topics: {len(data['topics'])}, glossary groups: {groups}, items: {items}, "
          f"figures: {sum(m.count('<figure') for _, m in html_fields(data))}")
    return ok


# ---------- figures (--figures) ----------

def svg_color(value):
    """Map a pdftocairo colour to (colour, opacity) that also works on dark backgrounds."""
    m = re.fullmatch(r"rgb\(([\d.]+)%, ([\d.]+)%, ([\d.]+)%\)", value)
    if not m:
        return value, None
    r, g, b = (float(x) / 100 for x in m.groups())
    if min(r, g, b) > 0.8:  # light tint: translucent, so light text stays readable
        if max(r, g, b) - min(r, g, b) < 0.02:
            return "currentColor", "0.08"
        return ("#3d6fd6", "0.12") if b >= r else ("#e0b000", "0.2")
    if max(r, g, b) < 0.05:
        return "currentColor", None
    if max(r, g, b) - min(r, g, b) < 0.02:
        return "#8a8a8a", None
    if b > max(r, g):
        return "#3d6fd6", None
    return ("#d9453d", None) if r > g else ("#2f9e4f", None)


def short_number(text, digits=2):
    value = f"{float(text):.{digits}f}".rstrip("0").rstrip(".")
    value = re.sub(r"^(-?)0\.", r"\1.", value)
    return "0" if value in ("-0", "") else value


def short_path(d, digits):
    out, previous = [], None
    for token in re.findall(r"[A-Za-z]|-?[\d.]+(?:e-?\d+)?", d):
        if token.isalpha():
            if token != previous or token == "M":
                out.append(token)
            previous = token
        else:
            number = short_number(token, digits)
            if out and not out[-1].isalpha() and number[0] != "-":
                out.append(" ")
            out.append(number)
    return "".join(out).strip()


def path_outside(element, width, height):
    """True for page decoration (tcolorbox frames) that reaches far beyond the figure."""
    numbers = [float(x) for x in re.findall(r"-?[\d.]+(?:e-?\d+)?", element.get("d", ""))]
    a, b, c, d, e, f = 1, 0, 0, 1, 0, 0
    if element.get("transform"):
        a, b, c, d, e, f = (float(x) for x in re.findall(r"-?[\d.]+(?:e-?\d+)?", element.get("transform")))
    points = list(zip(numbers[::2], numbers[1::2]))
    xs = [a * x + c * y + e for x, y in points]
    ys = [b * x + d * y + f for x, y in points]
    margin = 60  # clipped contour circles overshoot; box frames overshoot by hundreds of points
    return min(xs) < -margin or min(ys) < -margin or max(xs) > width + margin or max(ys) > height + margin


def clean_svg(svg_text, number):
    root = ET.fromstring(svg_text)
    for element in root.iter():
        element.tag = element.tag.split("}")[-1]
        element.attrib = {k.split("}")[-1]: v for k, v in element.attrib.items()}
    _, _, width, height = (float(x) for x in root.get("viewBox").split())
    prefix = f"aldine-fig{number}-"

    def drop_page_decoration(parent):
        for child in list(parent):
            if child.tag == "path" and path_outside(child, width, height):
                parent.remove(child)
            elif child.tag not in ("defs", "clipPath"):
                drop_page_decoration(child)

    drop_page_decoration(root)
    for element in root.iter():
        if element.tag == "g" and "id" in element.attrib and len(element) == 1:
            path = element[0]
            element.tag, element.attrib = path.tag, {"id": element.get("id"), **path.attrib}
            element.remove(path)
    # One decimal is below a tenth of a pixel for glyph outlines and halves their size.
    glyph_paths = set(root.find("defs").iter("path")) if root.find("defs") is not None else set()
    for element in root.iter():
        for key in ("fill", "stroke"):
            if key in element.attrib:
                color, opacity = svg_color(element.get(key))
                element.set(key, color)
                if opacity:
                    element.set(key + "-opacity", opacity)
        for key, default in (("fill-opacity", "1"), ("stroke-opacity", "1"), ("fill-rule", "nonzero"),
                             ("stroke-linecap", "butt"), ("stroke-linejoin", "miter")):
            if element.get(key) == default:
                del element.attrib[key]
        if "d" in element.attrib:
            element.set("d", short_path(element.get("d"), 1 if element in glyph_paths else 2))
        for key in ("x", "y"):
            if element.tag == "use" and key in element.attrib:
                element.set(key, short_number(element.get(key)))
        if "id" in element.attrib:
            element.set("id", prefix + element.get("id"))
        if element.get("href", "").startswith("#"):
            element.set("href", "#" + prefix + element.get("href")[1:])
        if "clip-path" in element.attrib:
            element.set("clip-path", element.get("clip-path").replace("url(#", "url(#" + prefix))
        element.text = element.tail = None
    root.attrib = {
        "xmlns": "http://www.w3.org/2000/svg",
        "viewBox": " ".join(short_number(x) for x in root.get("viewBox").split()),
        "width": str(round(width * 1.4)),
        "style": "max-width:100%;height:auto",
        "fill": "currentColor",
        "role": "img",
        "aria-label": f"{number}. ábra",
    }
    return ET.tostring(root, encoding="unicode").replace(" />", "/>")


def extract_figures():
    import pymupdf  # only needed for --figures

    document = pymupdf.open(PDF_PATH)
    FIGURE_DIR.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for number, (page_number, window) in enumerate(FIGURE_CROPS, 1):
            window = pymupdf.Rect(window)
            single = pymupdf.open()
            single.insert_pdf(document, from_page=page_number - 1, to_page=page_number - 1)
            page = single[0]
            boxes = [d["rect"] for d in page.get_drawings()]
            boxes += [pymupdf.Rect(line["bbox"]) for block in page.get_text("dict")["blocks"]
                      for line in block.get("lines", [])]
            inside = [r for r in boxes if r.x0 >= window.x0 and r.x1 <= window.x1
                      and r.y0 >= window.y0 and r.y1 <= window.y1]
            # Rect union ignores zero-height rules, hence the explicit min/max.
            crop = pymupdf.Rect(min(r.x0 for r in inside), min(r.y0 for r in inside),
                                max(r.x1 for r in inside), max(r.y1 for r in inside)) + (-2, -2, 2, 2)
            full = page.rect
            for outside in ((0, 0, full.width, crop.y0), (0, crop.y1, full.width, full.height),
                            (0, crop.y0, crop.x0, crop.y1), (crop.x1, crop.y0, full.width, crop.y1)):
                page.add_redact_annot(pymupdf.Rect(outside), fill=False)
            # Text only: MuPDF's line-art removal also deletes boxes inside the figure.
            page.apply_redactions(images=pymupdf.PDF_REDACT_IMAGE_NONE,
                                  graphics=pymupdf.PDF_REDACT_LINE_ART_NONE)
            page.set_mediabox(pymupdf.Rect(crop.x0, full.height - crop.y1, crop.x1, full.height - crop.y0))
            pdf_file, svg_file = Path(tmp) / f"{number}.pdf", Path(tmp) / f"{number}.svg"
            single.save(pdf_file, garbage=3)
            subprocess.run(["pdftocairo", "-svg", str(pdf_file), str(svg_file)], check=True)
            svg = clean_svg(svg_file.read_text(encoding="utf-8"), number)
            (FIGURE_DIR / f"{number}.svg").write_text(svg, encoding="utf-8")
            print(f"figure {number}: page {page_number}, {len(svg.encode()) / 1024:.1f} KB")


def main():
    args = sys.argv[1:]
    if args not in ([], ["--figures"]):
        sys.exit(__doc__)
    if args:
        extract_figures()
    figures = {}
    for number in range(1, len(FIGURE_CROPS) + 1):
        path = FIGURE_DIR / f"{number}.svg"
        if not path.exists():
            sys.exit(f"missing {path}; run with --figures first")
        figures[number] = path.read_text(encoding="utf-8")
    data, sources = convert(TEX_PATH.read_bytes(), figures)
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"wrote {OUTPUT_PATH.relative_to(ROOT)} ({OUTPUT_PATH.stat().st_size / 1024:.0f} KB)")
    if not run_checks(data, sources):
        sys.exit("CHECKS FAILED")


if __name__ == "__main__":
    main()
