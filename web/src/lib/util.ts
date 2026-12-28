export const DAY = 86_400_000;
const pad = (n: number) => String(n).padStart(2, "0");

/** Helyi naptári nap (nem UTC, hogy éjfél után is a jó nap jelenjen meg). */
export const dayKey = (d: Date | number = Date.now()) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
};

/** Naptári napok száma két időpont között. */
export const dayDiff = (from: number, to: number) => {
  const utc = (t: number) => {
    const d = new Date(t);
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  };
  return Math.round((utc(to) - utc(from)) / DAY);
};

export const fmtDate = (key: string) =>
  new Intl.DateTimeFormat("hu-HU", { month: "long", day: "numeric" }).format(new Date(`${key}T12:00:00`));
export const fmtClock = (sec: number) => `${pad(Math.floor(sec / 60))}:${pad(sec % 60)}`;

export const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const strip = (html: string) =>
  html
    .replace(/<\/?abbr[^>]*>/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export function shuffle<T>(xs: readonly T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
