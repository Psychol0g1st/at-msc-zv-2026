#!/usr/bin/env python3
"""A friss main.tex letöltése az Aldine-ból, majd átalakítása a tanulóoldalhoz. Csak olvas, az Aldine-ban nem módosít.

Használat:
    python3 scripts/sync_aldine.py            # letöltés, átalakítás, változott altételek listája
    python3 scripts/sync_aldine.py --pdf      # a lefordított PDF-et is letölti (az ábrák újravágásához)

A kapcsolat adatai a pi `aldine` MCP-bejegyzéséből jönnek (~/.pi/agent/mcp.json), vagy az
ALDINE_MCP_URL és ALDINE_MCP_TOKEN környezeti változóból. A repóba egyik sem kerül.
"""
from __future__ import annotations

import argparse
import datetime
import json
import os
import pathlib
import subprocess
import sys
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
TEX = ROOT / "sources/aldine_main.tex"
OUT = ROOT / "data/source/aldine.json"
TOPICS = ROOT / "data/topics.json"


def connection() -> tuple[str, str]:
    url, token = os.environ.get("ALDINE_MCP_URL"), os.environ.get("ALDINE_MCP_TOKEN")
    if url and token:
        return url, f"Bearer {token}"
    cfg = pathlib.Path.home() / ".pi/agent/mcp.json"
    entry = json.loads(cfg.read_text("utf-8"))["mcpServers"]["aldine"]
    auth = entry["headers"]["Authorization"]
    if auth.startswith("!"):
        auth = subprocess.run(["sh", "-c", auth[1:]], capture_output=True, text=True, check=True).stdout.strip()
    return entry["url"], auth


class Mcp:
    def __init__(self):
        self.url, self.auth = connection()
        self.session = None
        self.n = 0
        self.rpc(
            "initialize",
            {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "zv-sync", "version": "1"}},
        )
        self.rpc("notifications/initialized", {}, notify=True)

    def rpc(self, method, params, notify=False):
        self.n += 1
        body = {"jsonrpc": "2.0", "method": method, "params": params}
        if not notify:
            body["id"] = self.n
        headers = {
            "Authorization": self.auth,
            "Content-Type": "application/json",
            "Accept": "application/json, text/event-stream",
            "User-Agent": "zv-sync/1.0",
        }
        if self.session:
            headers["Mcp-Session-Id"] = self.session
        with urllib.request.urlopen(urllib.request.Request(self.url, json.dumps(body).encode(), headers), timeout=90) as r:
            self.session = r.headers.get("Mcp-Session-Id") or self.session
            raw, kind = r.read().decode(), r.headers.get("Content-Type", "")
        if notify:
            return None
        msgs = [json.loads(x[5:]) for x in raw.splitlines() if x.startswith("data:")] if "event-stream" in kind else [json.loads(raw)]
        msg = next(m for m in msgs if m.get("id") == self.n)
        if "error" in msg:
            raise SystemExit(f"Aldine-hiba: {msg['error'].get('message')}")
        return msg["result"]

    def call(self, tool, **args):
        r = self.rpc("tools/call", {"name": tool, "arguments": args})
        text = "\n".join(c.get("text", "") for c in r.get("content", []))
        if r.get("isError"):
            raise SystemExit(f"Aldine-hiba ({tool}): {text[:300]}")
        return json.loads(text)


def subs(path: pathlib.Path) -> dict[str, dict]:
    if not path.exists():
        return {}
    data = json.loads(path.read_text("utf-8"))
    return {sid: s for t in data["topics"].values() for sid, s in t["subtopics"].items()}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--project", default="ZV_2026_AT_MSc")
    ap.add_argument("--branch", default="main")
    ap.add_argument("--pdf", action="store_true")
    a = ap.parse_args()

    m = Mcp()
    found = [p for p in m.call("list_projects") if p["name"] == a.project]
    if not found:
        raise SystemExit(f"Nincs ilyen Aldine-projekt: {a.project}")
    pid, root_file = found[0]["id"], found[0]["rootFile"]

    parts, line, total, version = [], 1, None, None
    while total is None or line <= total:
        d = m.call("read_file", project=pid, branch=a.branch, path=root_file, from_line=line, to_line=line + 299)
        if version not in (None, d["fileVersion"]):
            raise SystemExit("A dokumentum letöltés közben változott, futtasd újra.")
        version, total, line = d["fileVersion"], d["totalLines"], d["to_line"] + 1
        parts.append(d["content"])
    text = "\n".join(parts)

    TEX.parent.mkdir(exist_ok=True)
    changed = not TEX.exists() or TEX.read_text("utf-8") != text
    if changed and TEX.exists():
        TEX.rename(TEX.with_name(f"aldine_main.{datetime.datetime.now():%Y-%m-%d_%H%M%S}.tex"))
    if changed:
        TEX.write_text(text, encoding="utf-8")
    print(f"{root_file}: {total} sor, {version}. változat, {'frissült' if changed else 'nem változott'}")

    if a.pdf:
        link = m.call("get_pdf_url", project=pid, branch=a.branch)
        req = urllib.request.Request(link["pdfUrl"], headers={"User-Agent": "zv-sync/1.0"})
        with urllib.request.urlopen(req, timeout=90) as r:
            TEX.with_suffix(".pdf").write_bytes(r.read())
        print("PDF letöltve" + (" (régebbi fordítás, mint a szöveg)" if link.get("pdfStale") else ""))

    before = subs(OUT)
    if subprocess.run([sys.executable, str(ROOT / "scripts/convert_aldine.py")]).returncode:
        raise SystemExit("Az átalakítás hibát jelzett, lásd fent.")
    after = subs(OUT)

    topics = json.loads(TOPICS.read_text("utf-8"))
    for t in topics["topics"]:
        rows = [after[s["id"]] for s in t["subtopics"]]
        for s, row in zip(t["subtopics"], rows):
            s["lineStart"], s["lineEnd"] = row["lineStart"], row["lineEnd"]
        t["lineEnd"] = max(t["subtopics"][-1]["lineEnd"], rows[-1]["lineEnd"])
        t["lineStart"] = min(t["lineStart"], rows[0]["lineStart"])
    TOPICS.write_text(json.dumps(topics, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    diff = [k for k in after if before and before.get(k, {}).get("html") != after[k]["html"]]
    if diff:
        print("Változott altételek, ezek leckéjét és kártyáit érdemes átnézni:")
        for k in diff:
            print(f"  {k} {after[k]['title']}")


if __name__ == "__main__":
    main()
