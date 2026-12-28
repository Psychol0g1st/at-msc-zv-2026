import { useState } from "react";
import { Download, Upload, type LucideIcon } from "lucide-react";
import { content } from "../lib/content";
import { href } from "../lib/router";
import { exportState, importState, update, useStore } from "../lib/state";
import { PomodoroSettings } from "../Pomodoro";
import { Page, Section, Segmented, Title } from "../ui";

type Theme = "auto" | "light" | "dark";
const readTheme = (): Theme => {
  try { const t = localStorage.getItem("zv_theme"); return t === "dark" || t === "light" ? t : "auto"; } catch { return "auto"; }
};
function applyTheme(t: Theme) {
  try { if (t === "auto") localStorage.removeItem("zv_theme"); else localStorage.setItem("zv_theme", t); } catch { /* a választás csak erre a megnyitásra szól */ }
  document.documentElement.classList.toggle("dark", t === "dark" || (t === "auto" && matchMedia("(prefers-color-scheme: dark)").matches));
}

export function More({ links }: { links: { to: string; label: string; icon: LucideIcon }[] }) {
  const s = useStore();
  const [theme, setTheme] = useState(readTheme);
  const [msg, setMsg] = useState("");
  const base = content.cards.filter((c) => c.tier === 1).length;
  return (
    <Page>
      <nav aria-label="További oldalak" className="mb-10 border-t border-line lg:hidden">
        {links.map((l) => <a key={l.to} href={href(l.to)} className="flex min-h-14 items-center gap-3 border-b border-line font-semibold"><l.icon size={19} className="text-muted" /> {l.label}</a>)}
      </nav>
      <Title>Beállítások</Title>
      <Section title="Megjelenés" className="mt-0">
        <Segmented label="Megjelenés" value={theme} onChange={(t) => { setTheme(t); applyTheme(t); }} options={[{ value: "auto", label: "Rendszer szerint" }, { value: "light", label: "Világos" }, { value: "dark", label: "Sötét" }]} />
      </Section>
      <Section title="Pakli">
        <Segmented label="Pakli" value={s.settings.deck} onChange={(v) => update((d) => { d.settings.deck = v; })} options={[{ value: "base", label: `Alap (${base})` }, { value: "all", label: `Teljes (${content.cards.length})` }]} />
        <p className="mt-3 max-w-[65ch] text-sm text-muted">Az alappakli elég ahhoz, hogy minden altételről tudj beszélni. A mélyítő kártyákat akkor kapcsold be, ha az alap már jól megy.</p>
      </Section>
      <PomodoroSettings />
      <Section title="Haladás">
        <p className="mb-4 max-w-[65ch] text-muted">A haladásod ebben a böngészőben van, máshol nem. Ha másik gépen vagy telefonon folytatnád, mentsd ki itt, és töltsd be ott.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn" onClick={exportState}><Download size={17} /> Haladás mentése fájlba</button>
          <label className="btn">
            <Upload size={17} /> Betöltés fájlból
            <input type="file" accept="application/json,.json" className="sr-only" onChange={async (e) => {
              const input = e.target;
              const file = input.files?.[0];
              if (!file) return;
              if (!confirm("A betöltött haladás felülírja a mostanit ebben a böngészőben. Folytatod?")) { input.value = ""; return; }
              try { await importState(file); setMsg("A haladás betöltve."); } catch (err) { setMsg(`Nem sikerült betölteni: ${err instanceof Error ? err.message : "hibás fájl"}`); }
              input.value = "";
            }} />
          </label>
        </div>
        <p role="status" className="mt-3 text-sm font-semibold">{msg}</p>
      </Section>
      <Section title="Anki">
        <p className="mb-4 max-w-[65ch] text-muted">Ugyanezek a kártyák Ankiban. Ha a régi paklit már betöltötted, az új rá is betölthető: a meglévő kártyák frissülnek, az ütemezésük megmarad.</p>
        <a className="btn" href="./AT_MSc_ZV_2026.apkg" download><Download size={17} /> Anki-pakli letöltése</a>
      </Section>
    </Page>
  );
}
