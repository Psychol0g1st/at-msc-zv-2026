import type { MouseEvent, ReactNode } from "react";
import { Pause, Play, Timer, X } from "lucide-react";
import { startFocus, startRest, stop, toggle, usePomodoro } from "./lib/pomodoro";
import { update, useStore } from "./lib/state";
import { cx, dayKey, fmtClock } from "./lib/util";
import { Section, Segmented } from "./ui";

/** Egérkattintás után elengedi a fókuszt, hogy a kártyáknál a szóköz ne az órát kapcsolja. */
const press = (fn: () => void) => (e: MouseEvent<HTMLButtonElement>) => {
  if (e.detail) e.currentTarget.blur();
  fn();
};
function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return <button type="button" aria-label={label} title={label} onClick={press(onClick)} className="btn btn-quiet w-10 shrink-0 px-0">{children}</button>;
}

const doneText = (f?: { rounds: number; min: number }) => (f ? `ma ${f.rounds} kör, ${f.min} perc` : "");

function Running() {
  const { timer, sec } = usePomodoro();
  if (!timer) return null;
  return (
    <>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold leading-tight text-muted">{timer.phase === "focus" ? "Tanulás" : "Szünet"}{timer.end === null && ", megállítva"}</span>
        <span role="timer" aria-label="Hátralévő idő" className="block font-serif text-xl font-semibold leading-tight tabular-nums">{fmtClock(sec)}</span>
      </span>
      <IconButton label={timer.end === null ? "Folytatás" : "Megállítás"} onClick={toggle}>{timer.end === null ? <Play size={18} /> : <Pause size={18} />}</IconButton>
      <IconButton label="Pomodoro leállítása" onClick={stop}><X size={18} /></IconButton>
    </>
  );
}

function Over() {
  const { timer } = usePomodoro();
  if (!timer) return null;
  const focus = timer.phase === "focus";
  return (
    <>
      <div className="flex items-start gap-1">
        <p role="status" className="min-w-0 flex-1 text-sm leading-snug">
          <b className="font-semibold">{focus ? "Vége a körnek." : "Vége a szünetnek."}</b>
          {focus && " Mondd el fejből, mit tanultál, aztán pihenj."}
        </p>
        <IconButton label="Pomodoro leállítása" onClick={stop}><X size={18} /></IconButton>
      </div>
      <div className="mt-2 flex gap-1.5">
        {focus && <button type="button" className="btn btn-main flex-auto whitespace-nowrap px-2" onClick={press(startRest)}>Szünet, {timer.rest} perc</button>}
        <button type="button" className={cx("btn flex-auto whitespace-nowrap px-2", !focus && "btn-main")} onClick={press(startFocus)}>Új kör</button>
      </div>
    </>
  );
}

/** Oldalsáv, széles képernyőn. */
export function PomodoroSide() {
  const { timer, sec } = usePomodoro();
  const s = useStore();
  if (!timer) {
    const done = doneText(s.focus[dayKey()]);
    return (
      <button type="button" onClick={press(startFocus)} title="Pomodoro indítása" className="flex min-h-10 w-full items-center gap-3 rounded-md border border-line px-3 py-1.5 text-left text-sm font-semibold hover:border-accent hover:text-accent">
        <Timer size={18} className="shrink-0" />
        <span className="min-w-0 flex-1">Pomodoro{done && <span className="block text-xs font-normal text-muted">{done}</span>}</span>
        <span className="font-normal tabular-nums text-muted">{s.settings.pomodoro} perc</span>
      </button>
    );
  }
  return (
    <section aria-label="Pomodoro" className="rounded-md border border-line bg-surface p-3">
      {sec === 0 ? <Over /> : <div className="flex items-center"><Running /></div>}
    </section>
  );
}

/** Az alsó menü fölött, telefonon és tableten. Csak akkor látszik, ha megy vagy lejárt. */
export function PomodoroDock() {
  const { timer, sec } = usePomodoro();
  if (!timer) return null;
  return (
    <section aria-label="Pomodoro" data-dock={sec === 0 ? "over" : "run"} className={cx("border-t border-line bg-surface px-4", sec === 0 ? "py-2.5" : "flex h-13 items-center")}>
      {sec === 0 ? <Over /> : <Running />}
    </section>
  );
}

/** Indítógomb a Ma oldalra, ahol nincs oldalsáv. */
export function PomodoroStart({ className }: { className?: string }) {
  const { timer } = usePomodoro();
  const s = useStore();
  if (timer) return null;
  const done = doneText(s.focus[dayKey()]);
  return (
    <div className={cx("flex flex-wrap items-center gap-x-4 gap-y-2", className)}>
      <button type="button" className="btn" onClick={press(startFocus)}><Timer size={17} /> Pomodoro, {s.settings.pomodoro} perc</button>
      {done && <span className="text-sm text-muted">{done}</span>}
    </div>
  );
}

export function PomodoroSettings() {
  const s = useStore();
  return (
    <Section title="Pomodoro">
      <div className="flex flex-wrap gap-3">
        <Segmented label="Kör hossza" value={String(s.settings.pomodoro) as "25" | "50"} onChange={(v) => update((d) => { d.settings.pomodoro = v === "50" ? 50 : 25; })} options={[{ value: "25", label: "25 perc, 5 szünet" }, { value: "50", label: "50 perc, 10 szünet" }]} />
        <Segmented label="Hang a végén" value={s.settings.chime ? "on" : "off"} onChange={(v) => update((d) => { d.settings.chime = v === "on"; })} options={[{ value: "on", label: "Hanggal" }, { value: "off", label: "Némán" }]} />
      </div>
      <p className="mt-3 max-w-[65ch] text-sm text-muted">Száz perc tanulás után 20 perc szünet jár. A szünet nem indul el magától, így be tudod fejezni, amit elkezdtél. Próbafelelet közben az óra nem ad hangot. Az új hossz a következő körtől él.</p>
      <PomodoroStart className="mt-4 lg:hidden" />
    </Section>
  );
}
