export type PomodoroTimes = { focus: number; rest: number; longRest: number; longAfter: number };

export const MAX_MINUTES = 1440;
export const validMinutes = (n: unknown): n is number =>
  typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= MAX_MINUTES;

export function presetTimes(preset: 25 | 50): PomodoroTimes {
  return { focus: preset, rest: preset === 50 ? 10 : 5, longRest: 20, longAfter: 100 };
}

export function validTimes(x: unknown): x is PomodoroTimes {
  if (!x || typeof x !== "object") return false;
  const t = x as Partial<PomodoroTimes>;
  return [t.focus, t.rest, t.longRest, t.longAfter].every(validMinutes);
}
