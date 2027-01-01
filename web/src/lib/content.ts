import raw from "../generated/content.json";
import type { SketchDiagram } from "../visuals/Sketch";

export type Question = { level: 1 | 2 | 3; q: string; a: string };
export type Quiz = { q: string; options: string[]; correct: number; why: string };
export type Lesson = {
  question: string;
  minutes: number;
  pretest: { q: string; a: string };
  plain: string;
  example: { title: string; body: string };
  terms: { term: string; meaning: string }[];
  sayIt: string[];
  pitfalls: { wrong: string; right: string }[];
  questions: Question[];
  quiz: Quiz[];
  related: string[];
};
/** A H végű mezők HTML-ek, bennük megjelölt rövidítésekkel. Az abbr a content.abbr sorszámait sorolja. */
export type Sub = { id: string; title: string; titleH: string; source: string | null; lesson: Lesson | null; abbr: number[] };
export type Abbr = { term: string; full: string; hu: string; note: string; noteH: string; subs: string[]; in?: string[] };
export type Foundation = { id: string; term: string; forms: string[]; short: string; explain: string; example: string; subs: string[] };
export type VisualView = "fit" | "rank" | "matrix" | "correlation" | "normal" | "baseline" | "sigmoid" | "margin";
export type Visualization = { id: string; subs: string[] } & (SketchDiagram | { view: VisualView; title: string; lead: string; takeaway: string });
export type Topic = {
  id: string;
  part: string;
  shortTitle: string;
  shortTitleH: string;
  titleH: string;
  plannedDay: string;
  bigPicture: string;
  outline: { min: number; say: string }[];
  glossary: { group: string; items: { term: string; def: string }[] }[];
  subs: Sub[];
};
export type CardType = "def" | "formula" | "compare" | "law" | "trap" | "update" | "why" | "apply";
export type Card = {
  id: string;
  topic: string;
  sub: string;
  type: CardType;
  tier: 1 | 2;
  difficulty: number;
  front: string;
  back: string;
  explain: string;
  example: string;
};
export type Matrix = { id: string; title: string; topics: string[]; columns: string[]; rows: string[][] };
export type PlanDay = { day: number; date: string; label: string; phase: number; focus: string; tasks: string[] };

export type SortGame = { id: string; title: string; titleH: string; subs: string[]; question: string; options: string[]; optionsH: string[]; items: { text: string; answer: number; why: string }[] };
export type OrderGame = { id: string; title: string; titleH: string; subs: string[]; question: string; steps: string[]; why: string };

type Content = {
  meta: { examDate: string; builtAt: string; hasSource: boolean };
  topics: Topic[];
  cards: Card[];
  feynman: Record<string, { checklist: string[]; traps: string[] }>;
  games: { sort: SortGame[]; order: OrderGame[] };
  matrices: Matrix[];
  plan: PlanDay[];
  abbr: Abbr[];
  foundations: Foundation[];
  visuals: Visualization[];
};
export const content = raw as unknown as Content;

export const EXAM = new Date(content.meta.examDate).getTime();
export const topicById = new Map(content.topics.map((t) => [t.id, t]));
export const allSubs = content.topics.flatMap((t) => t.subs.map((s) => ({ ...s, topic: t })));
export const subById = new Map(allSubs.map((s) => [s.id, s]));

function group(key: (c: Card) => string) {
  const m = new Map<string, Card[]>();
  for (const c of content.cards) m.set(key(c), [...(m.get(key(c)) ?? []), c]);
  return m;
}
export const cardsBySub = group((c) => c.sub);
export const cardsByTopic = group((c) => c.topic);

export const TYPE_LABEL: Record<CardType, string> = {
  def: "Fogalom",
  formula: "Képlet",
  compare: "Összehasonlítás",
  law: "Jog, szabvány",
  trap: "Csapda",
  update: "Friss változás",
  why: "Miért?",
  apply: "Alkalmazás",
};
export const LEVEL_LABEL = { 1: "Felidézés", 2: "Megértés", 3: "Alkalmazás" } as const;
