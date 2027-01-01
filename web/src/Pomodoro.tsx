import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Pause, Play, Settings2, Timer, X } from "lucide-react";
import { startFocus, startRest, stop, timesFor, toggle, usePomodoro } from "./lib/pomodoro";
import { MAX_MINUTES, validTimes, type PomodoroTimes } from "./lib/pomodoro-settings";
import { href, useRoute } from "./lib/router";
import { didSaveFail, update, useStore } from "./lib/state";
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
      <div className="flex min-w-0 rounded-md border border-line">
        <button type="button" onClick={press(startFocus)} title="Pomodoro indítása" className="flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-l-md px-2.5 py-1.5 text-left text-sm font-semibold hover:text-accent">
          <Timer size={18} className="shrink-0" />
          <span className="min-w-0 flex-1">Pomodoro{done && <span className="block text-xs font-normal text-muted">{done}</span>}</span>
          <span className="whitespace-nowrap font-normal tabular-nums text-muted">{timesFor(s.settings).focus} perc</span>
        </button>
        <a href={href("beallitasok?pomodoro=1")} aria-label="Pomodoro beállításai" title="Pomodoro beállításai" className="grid w-10 shrink-0 place-items-center rounded-r-md border-l border-line text-muted hover:text-accent"><Settings2 size={17} /></a>
      </div>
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
export function PomodoroStart({ className, settingsLink = true }: { className?: string; settingsLink?: boolean }) {
  const { timer } = usePomodoro();
  const s = useStore();
  if (timer) return null;
  const done = doneText(s.focus[dayKey()]);
  return (
    <div className={cx("flex flex-wrap items-center gap-x-4 gap-y-2", className)}>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn" onClick={press(startFocus)}><Timer size={17} /> Pomodoro, {timesFor(s.settings).focus} perc</button>
        {settingsLink && <a className="btn btn-quiet w-10 px-0" href={href("beallitasok?pomodoro=1")} aria-label="Pomodoro beállításai" title="Pomodoro beállításai"><Settings2 size={17} /></a>}
      </div>
      {done && <span className="text-sm text-muted">{done}</span>}
    </div>
  );
}

const TIME_FIELDS: [keyof PomodoroTimes, string][] = [
  ["focus", "Tanulás"], ["rest", "Rövid szünet"], ["longRest", "Hosszú szünet"], ["longAfter", "Hosszú szünet ennyi perc tanulásonként"],
];

function TimeForm({ times, save }: { times: PomodoroTimes; save: (times: PomodoroTimes) => void }) {
  return (
    <form className="mt-4" onSubmit={(e) => {
      e.preventDefault();
      const fields = new FormData(e.currentTarget);
      const next = Object.fromEntries(TIME_FIELDS.map(([key]) => [key, Number(fields.get(key))]));
      if (validTimes(next)) save(next);
    }}>
      <div className="grid max-w-xl grid-cols-2 gap-3 sm:grid-cols-4">
        {TIME_FIELDS.map(([key, label]) => (
          <label key={key} className="flex flex-col justify-end gap-1 text-sm font-medium">
            {label} (perc)
            <input name={key} type="number" min="1" max={MAX_MINUTES} step="1" required defaultValue={times[key]} className="field min-w-0" />
          </label>
        ))}
      </div>
      <button type="submit" className="btn mt-3">Idők mentése</button>
    </form>
  );
}

export function PomodoroSettings() {
  const { settings } = useStore();
  const { query } = useRoute();
  const jump = query.get("pomodoro") === "1";
  const target = useRef<HTMLDivElement>(null);
  const [msg, setMsg] = useState("");
  const [formVersion, setFormVersion] = useState(0);
  const times = timesFor(settings);
  useEffect(() => { if (jump) target.current?.focus(); }, [jump]);
  const saved = () => setMsg(didSaveFail() ? "A böngésző nem tudta elmenteni az időket. Erre a megnyitásra érvényesek." : "Az idők mentve.");

  return (
    <Section title="Pomodoro">
      <div ref={target} tabIndex={-1} aria-label="Pomodoro beállításai" className="scroll-mt-12">
        <div className="flex flex-wrap gap-3">
          <div role="group" aria-label="Gyorsbeállítások" className="flex flex-wrap gap-2">
            {([25, 50] as const).map((n) => <button key={n} type="button" className={cx("btn", !settings.pomodoroCustom && settings.pomodoro === n && "border-accent bg-tint text-accent")} aria-pressed={!settings.pomodoroCustom && settings.pomodoro === n} onClick={() => {
              update((d) => { d.settings.pomodoro = n; delete d.settings.pomodoroCustom; });
              setFormVersion((v) => v + 1);
              saved();
            }}>{n} perc, {n === 25 ? 5 : 10} szünet</button>)}
          </div>
          <Segmented label="Hang a végén" value={settings.chime ? "on" : "off"} onChange={(v) => update((d) => { d.settings.chime = v === "on"; })} options={[{ value: "on", label: "Hanggal" }, { value: "off", label: "Némán" }]} />
        </div>
        <TimeForm key={`${JSON.stringify(times)}-${formVersion}`} times={times} save={(next) => {
          update((d) => { d.settings.pomodoroCustom = next; });
          saved();
        }} />
        <p role="status" className="mt-2 text-sm font-semibold">{msg}</p>
        <p className="mt-3 max-w-[65ch] text-sm text-muted">A szünetet te indítod. A hosszú szünet az aznap befejezett körök összideje alapján jár. Az új idők a következő tanulókörtől érvényesek. Próbafelelet közben az óra nem ad hangot.</p>
        <PomodoroStart className="mt-4 lg:hidden" settingsLink={false} />
      </div>
    </Section>
  );
}
