import { DefaultScheduler, State as Phase } from "ts-fsrs";
import { content, EXAM, type Card } from "./content";
import { getState, update, type CardState, type State } from "./state";
import { DAY, dayDiff, dayKey } from "./util";

export type Grade = 1 | 2 | 3 | 4;

/** A tanulási terv szerint eddig a napig jön új kártya. */
export const LAST_NEW_DAY = "2027-01-04";

const scheduler = await DefaultScheduler({
  version: "FSRS-6",
  desiredRetention: 0.9,
  enableShortTerm: true,
  learningSteps: ["15m"],
  relearningSteps: ["15m"],
  enableFuzz: false,
  // Minden látott kártya legkésőbb a vizsga előtti napon visszatér.
  maximumInterval: Math.max(1, dayDiff(Date.now(), EXAM) - 1),
});

function toFsrs(cs: CardState | undefined, now: Date) {
  const blank = scheduler.newCard({ now });
  if (!cs?.S) return blank;
  // A korábbi oldal nem tárolt fázist: ott az „Újra” után tanulási, egyébként ismétlési szakasz volt.
  const phase = cs.st ?? (cs.lastRating === 1 ? Phase.Relearning : Phase.Review);
  return {
    ...blank,
    stability: cs.S,
    difficulty: Math.min(10, Math.max(1, cs.D)),
    state: phase,
    scheduleStatus: phase === Phase.Review ? "review" : "learning",
    dueAt: new Date(cs.due),
    lastReviewAt: new Date(cs.last),
    reps: cs.reps,
    lapses: cs.lapses,
    learningStep: cs.ls ?? 0,
    scheduledDays: Math.max(0, Math.round((cs.due - cs.last) / DAY)),
  } as typeof blank;
}

export function preview(cs: CardState | undefined): Record<Grade, number> {
  const now = new Date();
  const out = {} as Record<Grade, number>;
  for (const p of scheduler.preview({ card: toFsrs(cs, now), now })) {
    out[p.grade as Grade] = p.card.dueAt.getTime() - now.getTime();
  }
  return out;
}

export function rate(card: Card, grade: Grade) {
  const now = new Date();
  const old = getState().cardStates[card.id];
  const { card: n } = scheduler.review({ card: toFsrs(old, now), grade, now });
  update((d) => {
    d.cardStates[card.id] = {
      S: n.stability,
      D: n.difficulty,
      reps: n.reps,
      lapses: n.lapses,
      last: now.getTime(),
      due: n.dueAt.getTime(),
      lastRating: grade,
      st: n.state,
      ls: n.learningStep,
    };
    const day = (d.days[dayKey()] ??= { fresh: 0, review: 0 });
    if (old) day.review++;
    else day.fresh++;
  });
}

/** Becsült felidézési esély adott időpontban (0–1). */
export function recallAt(cs: CardState | undefined, at: number) {
  if (!cs?.S) return 0;
  return scheduler.model.forgettingCurve({ stability: cs.S, difficulty: cs.D }, Math.max(0, (at - cs.last) / DAY));
}

export function fmtWait(ms: number) {
  if (ms < 60 * 60_000) return `${Math.max(1, Math.round(ms / 60_000))} perc`;
  if (ms < 20 * 3_600_000) return `${Math.round(ms / 3_600_000)} óra`;
  return `${Math.max(1, Math.round(ms / DAY))} nap`;
}

export const inDeck = (s: State) => (c: Card) => s.settings.deck === "all" || c.tier === 1;
export const isDue = (s: State, c: Card, now = Date.now()) => {
  const cs = s.cardStates[c.id];
  return !!cs && cs.due <= now;
};

/** Hány új kártya kell naponta, hogy a pakli az új kártyák utolsó napjára elfogyjon. */
export function newQuota(s: State) {
  const done = s.days[dayKey()]?.fresh ?? 0;
  const left = content.cards.filter(inDeck(s)).filter((c) => !s.cardStates[c.id]).length;
  const daysLeft = Math.max(1, dayDiff(Date.now(), new Date(`${LAST_NEW_DAY}T12:00:00`).getTime()) + 1);
  const perDay = Math.ceil((left + done) / daysLeft);
  return { perDay, done, left, today: Math.min(left, Math.max(0, perDay - done)) };
}
