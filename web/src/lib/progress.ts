import { allSubs, content, type Lesson } from "./content";
import { subState, type State, type Status, type SubState } from "./state";
import { dayDiff, dayKey } from "./util";

/** Ennyi nap után kérdezzük vissza az altételt. A gyengébb hamarabb jön elő. */
const RETURN_AFTER: Record<Exclude<Status, "unseen">, number> = { red: 1, amber: 2, green: 4 };

/** Visszakérdezésre esedékes altételek, a leggyengébb elöl. */
export function dueSubs(s: State) {
  const rank = { red: 0, amber: 1, green: 2, unseen: 3 };
  return allSubs
    .map((x) => ({ sub: x, st: subState(s, x.id) }))
    .filter(({ st }) => st.status !== "unseen" && st.lastReviewed && dayDiff(new Date(st.lastReviewed).getTime(), Date.now()) >= RETURN_AFTER[st.status])
    .sort((a, b) => rank[a.st.status] - rank[b.st.status] || a.st.lastReviewed!.localeCompare(b.st.lastReviewed!));
}

export function counts(s: State, topicId?: string) {
  const c: Record<Status, number> = { unseen: 0, red: 0, amber: 0, green: 0 };
  for (const t of s.topics) if (!topicId || t.id === topicId) for (const x of t.subtopics) c[x.status]++;
  return c;
}

export const planToday = () => content.plan.find((d) => d.date === dayKey());
export const topicsIn = (text: string) => [...new Set(text.match(/\b[EG]\d\b/g) ?? [])];

/** A következő még új altétel: előbb a mai terv tételeiből, azután tervezett nap szerint. */
export function nextLesson(s: State) {
  const today = topicsIn(planToday()?.focus ?? "");
  const fresh = allSubs.filter((x) => subState(s, x.id).status === "unseen");
  return fresh.find((x) => today.includes(x.topic.id)) ?? fresh.sort((a, b) => a.topic.plannedDay.localeCompare(b.topic.plannedDay))[0];
}

/** Javasolt állapot az önellenőrzésből. A megnyitás önmagában nem számít, csak a felidézés. */
export function suggest(lesson: Lesson, st: SubState, said: number): Status | null {
  const quiz = Object.values(st.quiz ?? {});
  const qa = Object.values(st.qa ?? {});
  if (qa.length + quiz.length < 3) return null;
  const points = quiz.filter(Boolean).length + qa.reduce<number>((a, g) => a + (g - 1) / 2, 0) + (2 * said) / lesson.sayIt.length;
  const share = points / (quiz.length + qa.length + 2);
  return share >= 0.8 ? "green" : share >= 0.5 ? "amber" : "red";
}
