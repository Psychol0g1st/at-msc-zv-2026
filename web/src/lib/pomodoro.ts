import { useSyncExternalStore } from "react";
import { getState, update } from "./state";
import { dayKey, fmtClock } from "./util";
import { presetTimes, validMinutes, type PomodoroTimes } from "./pomodoro-settings";

/*
 * A futó óra külön kulcsban van, így túléli az újratöltést, minden lapon ugyanaz, és nem kerül a kimentett haladásba.
 * A befejezett körök száma a haladás része (state.focus).
 */
const KEY = "zv_pomodoro";
const MIN = 60_000;
export const timesFor = (settings: ReturnType<typeof getState>["settings"]) => settings.pomodoroCustom ?? presetTimes(settings.pomodoro);

/** Fut: end számít. Áll: end null, left a hátralévő idő. Lejárt: end null, left 0, at a lejárat ideje. */
export type Pomodoro = { phase: "focus" | "rest"; min: number; end: number | null; left: number; rest: number; at?: number; longRest?: number; longAfter?: number };
type Snapshot = { timer: Pomodoro | null; sec: number };

let canSave = true;
function read(): Pomodoro | null {
  try {
    const t = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return t && (t.phase === "focus" || t.phase === "rest") && t.min > 0 && (t.end === null || t.end > 0) ? t : null;
  } catch {
    return null;
  }
}

let snap: Snapshot = { timer: null, sec: 0 };
let title = document.title;
let stopClock: (() => void) | null = null;
const listeners = new Set<() => void>();

function show(timer: Pomodoro | null) {
  const ms = timer ? (timer.end === null ? timer.left : Math.max(0, timer.end - Date.now())) : 0;
  const sec = Math.ceil(ms / 1000);
  if (timer === snap.timer && sec === snap.sec) return;
  snap = { timer, sec };
  paintTitle();
  listeners.forEach((f) => f());
}
function paintTitle() {
  const { timer, sec } = snap;
  document.title = !timer ? title : `${sec ? fmtClock(sec) : timer.phase === "focus" ? "Vége a körnek" : "Vége a szünetnek"} | ${title}`;
}
export function setTitle(t: string) {
  title = t;
  paintTitle();
}

function set(timer: Pomodoro | null) {
  try {
    if (timer) localStorage.setItem(KEY, JSON.stringify(timer));
    else localStorage.removeItem(KEY);
    canSave = true;
  } catch {
    canSave = false;
  }
  show(timer);
  clock();
}

// Háttérben lévő lapon a böngésző percenként egyre lassítja a setIntervalt, a Workert nem.
function clock() {
  const need = !!snap.timer?.end;
  if (!need) {
    stopClock?.();
    stopClock = null;
  } else if (!stopClock) {
    const plain = () => {
      const h = setInterval(tick, 500);
      stopClock = () => clearInterval(h);
    };
    try {
      const w = new Worker(URL.createObjectURL(new Blob(["setInterval(() => postMessage(0), 500)"], { type: "text/javascript" })));
      w.onmessage = tick;
      w.onerror = plain;
      stopClock = () => w.terminate();
    } catch {
      plain();
    }
  }
}

function tick() {
  const t = snap.timer;
  if (!t?.end) return;
  const late = Date.now() - t.end;
  if (late < 0) return show(t);
  const stored = canSave ? read() : t;
  if (stored?.end !== t.end) { // egy másik lap már lezárta
    show(stored);
    return clock();
  }
  if (late > 60 * MIN) return set(null); // rég bezárt oldal: nem tudjuk, tanultál-e
  let rest = t.rest;
  if (t.phase === "focus") {
    const day = dayKey(t.end);
    const before = getState().focus[day]?.min ?? 0;
    const defaults = presetTimes(25);
    const after = validMinutes(t.longAfter) ? t.longAfter : defaults.longAfter;
    if (Math.floor((before + t.min) / after) > Math.floor(before / after)) {
      rest = validMinutes(t.longRest) ? t.longRest : defaults.longRest;
    }
    set({ ...t, end: null, left: 0, rest, at: t.end });
    update((d) => {
      const f = (d.focus[day] ??= { rounds: 0, min: 0 });
      f.rounds++;
      f.min += t.min;
    });
  } else set({ ...t, end: null, left: 0, at: t.end });
  chime();
}

let audio: AudioContext | undefined;
function chime() {
  // Próbafelelet közben nem szól bele: ott saját óra megy.
  if (!getState().settings.chime || location.hash.startsWith("#/felelet")) return;
  try {
    audio ??= new AudioContext();
    void audio.resume();
    [660, 880].forEach((hz, i) => {
      const at = audio!.currentTime + 0.05 + i * 0.35;
      const o = audio!.createOscillator();
      const g = audio!.createGain();
      o.frequency.value = hz;
      g.gain.setValueAtTime(0.18, at);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.8);
      o.connect(g).connect(audio!.destination);
      o.start(at);
      o.stop(at + 0.8);
    });
  } catch { /* hang nélkül is működik */ }
}

function start(phase: Pomodoro["phase"], min: number, rest: number, times?: PomodoroTimes) {
  try {
    audio ??= new AudioContext(); // kattintásra kell létrejönnie, különben a böngésző némítja
    void audio.resume();
  } catch { /* hang nélkül is működik */ }
  set({ phase, min, rest, left: min * MIN, end: Date.now() + min * MIN, longRest: times?.longRest, longAfter: times?.longAfter });
}
export function startFocus() {
  const times = timesFor(getState().settings);
  start("focus", times.focus, times.rest, times);
}
export const startRest = () => start("rest", snap.timer?.rest ?? 5, 0);
export const stop = () => set(null);
export function toggle() {
  const t = snap.timer;
  if (!t) return;
  if (t.end) set({ ...t, end: null, left: Math.max(1000, t.end - Date.now()) });
  else set({ ...t, end: Date.now() + t.left });
}

addEventListener("storage", (e) => {
  if (e.key !== KEY) return;
  show(read());
  clock();
});
document.addEventListener("visibilitychange", tick);

show(read());
if (snap.timer?.at && Date.now() - snap.timer.at > 60 * MIN) set(null); // a tegnapi kör vége ma már nem érdekes
clock();
tick();

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};
export const usePomodoro = () => useSyncExternalStore(subscribe, () => snap);
