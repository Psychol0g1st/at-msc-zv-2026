import { useSyncExternalStore } from "react";
import { content } from "./content";
import { dayKey } from "./util";
import { validTimes, type PomodoroTimes } from "./pomodoro-settings";

/*
 * A tárolt alak a korábbi oldal bővítése: ugyanaz a kulcs, ugyanazok a mezők, így a régi haladás és a
 * progress.json is megmarad. Új mezők: subtopics[].opened / quiz / qa, days, games, focus, settings, lastLesson.
 */
const KEY = "at_msc_zv_2026_state_v1";
const BACKUP = `${KEY}_backup`;

export type Status = "unseen" | "red" | "amber" | "green";
export type SelfGrade = 1 | 2 | 3;
export type SubState = {
  id: string;
  status: Status;
  lastReviewed: string | null;
  opened?: string;
  quiz?: Record<string, boolean>;
  qa?: Record<string, SelfGrade>;
};
export type TopicState = {
  id: string;
  status: Status;
  oralScore: number | null;
  recallAttempts: number;
  lastReviewed: string | null;
  notes: string;
  subtopics: SubState[];
};
export type CardState = {
  S: number;
  D: number;
  reps: number;
  lapses: number;
  last: number;
  due: number;
  lastRating: number;
  st?: number;
  ls?: number;
};
export type OralEntry = { at: string; topic: string; score: number; rubric: Record<string, number> };
export type GameState = { plays: number; last: number; of: number; best: number; at: string; missed: number[] };
export type View = "plain" | "source" | "both";
export type State = {
  schemaVersion: number;
  examDate: string;
  updatedAt: string;
  topics: TopicState[];
  cardStates: Record<string, CardState>;
  doneDays: Record<string, boolean>;
  history: OralEntry[];
  days: Record<string, { fresh: number; review: number }>;
  games: Record<string, GameState>;
  focus: Record<string, { rounds: number; min: number }>; // befejezett pomodorók naponta
  settings: { view: View; deck: "base" | "all"; pomodoro: 25 | 50; pomodoroCustom?: PomodoroTimes; chime: boolean };
  lastLesson?: string;
};

const isStatus = (s: unknown): s is Status => s === "unseen" || s === "red" || s === "amber" || s === "green";
type Loose = Record<string, any>;
const obj = (x: unknown): Loose => (x && typeof x === "object" && !Array.isArray(x) ? (x as Loose) : {});
const byId = (x: unknown) => new Map<string, Loose>((Array.isArray(x) ? x : []).map((t: Loose) => [t?.id, t]));

function normalize(p: Loose): State {
  const saved = byId(p.topics);
  const settings = obj(p.settings);
  return {
    ...p, // ismeretlen mezőt nem dobunk el
    schemaVersion: 1,
    examDate: content.meta.examDate,
    updatedAt: p.updatedAt ?? new Date().toISOString(),
    topics: content.topics.map((t) => {
      const s = obj(saved.get(t.id));
      const subs = byId(s.subtopics);
      return {
        id: t.id,
        status: isStatus(s.status) ? s.status : "unseen",
        oralScore: typeof s.oralScore === "number" ? s.oralScore : null,
        recallAttempts: Number(s.recallAttempts) || 0,
        lastReviewed: s.lastReviewed ?? null,
        notes: typeof s.notes === "string" ? s.notes : "",
        subtopics: t.subs.map((x) => {
          const o = obj(subs.get(x.id));
          return { ...o, id: x.id, status: isStatus(o.status) ? o.status : "unseen", lastReviewed: o.lastReviewed ?? null };
        }),
      };
    }),
    cardStates: obj(p.cardStates),
    doneDays: obj(p.doneDays),
    history: Array.isArray(p.history) ? p.history : [],
    days: obj(p.days),
    games: obj(p.games),
    focus: obj(p.focus),
    settings: {
      view: "both", deck: "base", chime: true, ...settings,
      pomodoro: settings.pomodoro === 50 ? 50 : 25,
      pomodoroCustom: validTimes(settings.pomodoroCustom) ? settings.pomodoroCustom : undefined,
    },
  };
}

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (!localStorage.getItem(BACKUP)) localStorage.setItem(BACKUP, raw);
      return normalize(parsed);
    }
  } catch (e) {
    console.warn("A mentett állapot nem olvasható", e);
  }
  return normalize({});
}

let state = load();
let saveFailed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((f) => f());

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    saveFailed = false;
  } catch {
    saveFailed = true;
  }
}

export const getState = () => state;
export const didSaveFail = () => saveFailed;

export function update(fn: (draft: State) => void) {
  const next = structuredClone(state);
  fn(next);
  next.updatedAt = new Date().toISOString();
  state = next;
  persist();
  emit();
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};
export const useStore = () => useSyncExternalStore(subscribe, getState);

// Másik lapon történt mentés átvétele, hogy a két lap ne írja felül egymást.
addEventListener("storage", (e) => {
  if (e.key !== KEY || !e.newValue) return;
  try {
    state = normalize(JSON.parse(e.newValue));
    emit();
  } catch {
    // sérült érték: marad a mostani állapot
  }
});

export const topicState = (s: State, id: string) => s.topics.find((t) => t.id === id)!;
export const subState = (s: State, id: string) => topicState(s, id.split(".")[0]).subtopics.find((x) => x.id === id)!;

export function setSubStatus(id: string, status: Status) {
  update((d) => {
    const s = subState(d, id);
    s.status = status;
    s.lastReviewed = new Date().toISOString();
  });
}

export function recordGame(id: string, score: number, of: number, missed: number[] = []) {
  update((d) => {
    const old = d.games[id];
    d.games[id] = { plays: (old?.plays ?? 0) + 1, last: score, of, best: Math.max(old?.best ?? 0, score), at: new Date().toISOString(), missed };
  });
}

export function exportState() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: "application/json" }));
  a.download = `zv-haladas-${dayKey()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export async function importState(file: File) {
  const parsed = JSON.parse(await file.text());
  if (!Array.isArray(parsed?.topics)) throw new Error("Ebben a fájlban nincs haladás (hiányzik a topics mező).");
  localStorage.setItem(`${KEY}_before_import`, JSON.stringify(state));
  state = normalize(parsed);
  persist();
  emit();
}
