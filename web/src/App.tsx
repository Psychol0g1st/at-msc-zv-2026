import { useEffect } from "react";
import { BookA, BookOpen, CalendarDays, Ellipsis, House, Layers, Mic, Puzzle, Settings, Table2, type LucideIcon } from "lucide-react";
import { EXAM, topicById } from "./lib/content";
import { setTitle } from "./lib/pomodoro";
import { href, useRoute } from "./lib/router";
import { didSaveFail, subState, useStore } from "./lib/state";
import { cx, dayDiff } from "./lib/util";
import { PomodoroDock, PomodoroSide } from "./Pomodoro";
import { Tip } from "./Tip";
import { Rich, StatusIcon } from "./ui";
import { Cards } from "./pages/Cards";
import { Compare } from "./pages/Compare";
import { Games } from "./pages/Games";
import { Glossary } from "./pages/Glossary";
import { LessonPage } from "./pages/Lesson";
import { More } from "./pages/More";
import { Oral } from "./pages/Oral";
import { Plan } from "./pages/Plan";
import { Today } from "./pages/Today";
import { TopicPage, Topics } from "./pages/Topics";

type NavItem = { to: string; label: string; icon: LucideIcon; match: string[] };
const NAV: NavItem[] = [
  { to: "", label: "Ma", icon: House, match: ["", "ma"] },
  { to: "tetelek", label: "Tételek", icon: BookOpen, match: ["tetelek", "tetel", "lecke"] },
  { to: "kartyak", label: "Kártyák", icon: Layers, match: ["kartyak"] },
  { to: "felelet", label: "Felelet", icon: Mic, match: ["felelet"] },
];
const EXTRA: NavItem[] = [
  { to: "jatekok", label: "Játékok", icon: Puzzle, match: ["jatekok"] },
  { to: "osszehasonlitas", label: "Összehasonlítás", icon: Table2, match: ["osszehasonlitas"] },
  { to: "fogalmak", label: "Fogalomtár", icon: BookA, match: ["fogalmak"] },
  { to: "terv", label: "Ütemterv", icon: CalendarDays, match: ["terv"] },
  { to: "beallitasok", label: "Beállítások", icon: Settings, match: ["beallitasok"] },
];

function screen(parts: string[]) {
  const [page = "", id = "", detail] = parts;
  switch (page) {
    case "tetelek": return <Topics />;
    case "tetel": return <TopicPage key={id} id={id} />;
    case "lecke": return <LessonPage key={id} id={id} />;
    case "kartyak": return <Cards browse={id === "lista"} />;
    case "felelet": return <Oral preset={id} />;
    case "jatekok": return <Games key={id} id={id} />;
    case "osszehasonlitas": return <Compare />;
    case "fogalmak": return <Glossary only={id === "roviditesek"} foundations={id === "alapok"} selected={id === "alapok" ? detail : undefined} />;
    case "terv": return <Plan />;
    case "beallitasok":
    case "tobb": return <More links={EXTRA.slice(0, 4)} />;
    default: return <Today />;
  }
}

export function App() {
  const { parts, path } = useRoute();
  const state = useStore();
  const page = parts[0] ?? "";
  const topic = page === "tetel" || page === "lecke" ? topicById.get((parts[1] ?? "").split(".")[0]) : undefined;
  const days = dayDiff(Date.now(), EXAM);

  useEffect(() => {
    scrollTo(0, 0);
    setTitle(`${[...NAV, ...EXTRA].find((n) => n.match.includes(page))?.label ?? "Ma"}${parts[1] ? ` ${parts[1]}` : ""} | AT MSc záróvizsga`);
  }, [path]);

  const link = (n: NavItem) => {
    const on = n.match.includes(page);
    return (
      <a key={n.to} href={href(n.to)} aria-current={on ? "page" : undefined} className={cx("flex min-h-10 items-center gap-3 rounded-md px-3 text-sm font-semibold", on ? "bg-tint text-accent" : "text-ink hover:bg-sunken")}>
        <n.icon size={18} className="shrink-0" /> {n.label}
      </a>
    );
  };

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <a href="#tartalom" onClick={(e) => { e.preventDefault(); document.getElementById("tartalom")?.focus(); }} className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:bg-surface focus:p-3">
        Ugrás a tartalomhoz
      </a>
      <Tip />
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 overflow-y-auto border-r border-line px-3 py-6 lg:flex">
        <a href={href("")} className="px-3 font-serif text-lg font-semibold leading-tight">
          AT MSc záróvizsga
          <span className="mt-1 block font-sans text-sm font-normal text-muted">{days > 0 ? `még ${days} nap` : days === 0 ? "ma van" : "lezárult"}</span>
        </a>
        <PomodoroSide />
        <nav aria-label="Fő menü" className="grid gap-0.5">{NAV.map(link)}</nav>
        {topic ? (
          <nav aria-label={`${topic.id} altételei`} className="border-t border-line pt-4">
            <a href={href(`tetel/${topic.id}`)} className="block px-3 pb-2 text-sm font-semibold leading-snug hover:text-accent">{topic.id}. <Rich inline html={topic.shortTitleH} /></a>
            {topic.subs.map((s) => {
              const on = parts[1] === s.id;
              return (
                <a key={s.id} href={href(`lecke/${s.id}`)} aria-current={on ? "page" : undefined} className={cx("flex items-start gap-2 rounded-md px-3 py-1.5 text-sm leading-snug", on ? "bg-tint font-semibold text-accent" : "text-muted hover:bg-sunken hover:text-ink")}>
                  <StatusIcon status={subState(state, s.id).status} size={15} className="mt-0.5" />
                  <Rich inline html={s.titleH} className="min-w-0" />
                </a>
              );
            })}
          </nav>
        ) : (
          <nav aria-label="További oldalak" className="grid gap-0.5 border-t border-line pt-4">{EXTRA.map(link)}</nav>
        )}
      </aside>

      <main id="tartalom" tabIndex={-1} className="min-w-0 pb-[calc(7rem+var(--dock))] outline-none lg:pb-20">
        {didSaveFail() && (
          <p role="alert" className="bg-red px-4 py-2 text-sm font-semibold text-bg">
            A böngésző nem engedi menteni a haladást. Privát ablakban vagy betelt tárhelynél fordul elő; exportáld a haladást a Beállításokban.
          </p>
        )}
        {screen(parts)}
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20 lg:hidden">
        <PomodoroDock />
        <nav aria-label="Fő menü" className="grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]">
          {[...NAV, { to: "tobb", label: "Több", icon: Ellipsis, match: ["tobb", ...EXTRA.flatMap((e) => e.match)] }].map((n) => {
            const on = n.match.includes(page);
            return (
              <a key={n.to} href={href(n.to)} aria-current={on ? "page" : undefined} className={cx("flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold", on ? "text-accent" : "text-muted")}>
                <n.icon size={21} /> {n.label}
              </a>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
