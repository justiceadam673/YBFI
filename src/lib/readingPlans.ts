import { bibleBooks, OLD_TESTAMENT_BOOKS, type BibleBook } from "@/data/bible";
import { addDays, daysBetween } from "@/lib/dates";

export const PLAN_KINDS = ["bible", "book"] as const;
export type PlanKind = (typeof PLAN_KINDS)[number];

export const BIBLE_SCOPES = [
  { key: "whole", name: "The whole Bible", detail: "Genesis to Revelation" },
  { key: "together", name: "Old and New Testament together", detail: "The whole Bible, with some of both all the way" },
  { key: "new", name: "The New Testament", detail: "Matthew to Revelation" },
  { key: "old", name: "The Old Testament", detail: "Genesis to Malachi" },
  { key: "gospels", name: "The Gospels", detail: "Matthew, Mark, Luke and John" },
  { key: "letters", name: "The letters", detail: "Romans to Jude" },
  { key: "psalms-proverbs", name: "Psalms and Proverbs", detail: "Both together, all the way" },
  { key: "custom", name: "Books I choose", detail: "Pick any books of the Bible" },
] as const;
export type BibleScope = (typeof BIBLE_SCOPES)[number]["key"];

/** The least a plan asks for on an average day: the same as the core habits in Billionaire's Corner. */
export const LEAST_A_DAY: Record<PlanKind, number> = { bible: 3, book: 10 };

/** The longest a plan may take for what is left to read. */
export const longestPlan = (kind: PlanKind, left: number) => Math.max(1, Math.floor(left / LEAST_A_DAY[kind]));

/** The shortest answer that counts as a note or a reason. */
export const LEAST_WORDS = { note: 20, reason: 20 } as const;
export const MOST_WORDS = 1000;

/** A plan made by mistake can be deleted for this long. After that it can only be finished or stopped. */
export const MISTAKE_HOURS = 24;

export interface ReadingPlan {
  id: string;
  kind: PlanKind;
  title: string;
  author: string | null;
  scope: BibleScope | null;
  /** The chosen Bible books, for the "custom" scope. */
  books: string[];
  /** Chapters in a Bible plan, pages in a book plan. */
  total: number;
  /** How many of them have been read. */
  position: number;
  start_day: string;
  end_day: string;
  /** Where the current schedule counts from. It moves when the length is changed. */
  anchor: { day: string; position: number };
  /** Where the member stood when they first read on their latest reading day. */
  day_start: { day: string; position: number } | null;
  finished_at: string | null;
  /** The time of day the member promised to read, as 05:00. */
  read_at: string | null;
  /** The finish date was moved back once. It can't move back again. */
  extended: boolean;
  stopped_at: string | null;
  stop_reason: string | null;
  /** Why the member gave it more time. */
  extend_reason?: string;
  created_at: string;
}

/** What the member wrote on finishing a day's reading. */
export interface ReadingNote {
  id: string;
  day: string;
  text: string;
}

export interface Chapter {
  book: BibleBook;
  chapter: number;
  verses: number;
}

const chaptersOf = (books: readonly BibleBook[]): Chapter[] =>
  books.flatMap((book) => book.verses.map((verses, index) => ({ book, chapter: index + 1, verses })));

/** Mixes two lists so that both start and finish at about the same time. */
const together = (first: Chapter[], second: Chapter[]) =>
  [...first.map((item, i) => ({ item, at: (i + 0.5) / first.length })), ...second.map((item, i) => ({ item, at: (i + 0.5) / second.length }))]
    .sort((a, b) => a.at - b.at)
    .map(({ item }) => item);

const oldTestament = bibleBooks.slice(0, OLD_TESTAMENT_BOOKS);
const newTestament = bibleBooks.slice(OLD_TESTAMENT_BOOKS);
const named = (...ids: string[]) => bibleBooks.filter((book) => ids.includes(book.id));

const buildChapters = (scope: BibleScope, books: readonly string[]): Chapter[] => {
  switch (scope) {
    case "whole": return chaptersOf(bibleBooks);
    case "together": return together(chaptersOf(oldTestament), chaptersOf(newTestament));
    case "new": return chaptersOf(newTestament);
    case "old": return chaptersOf(oldTestament);
    case "gospels": return chaptersOf(newTestament.slice(0, 4));
    case "letters": return chaptersOf(newTestament.slice(5, -1));
    case "psalms-proverbs": return together(chaptersOf(named("psalms")), chaptersOf(named("proverbs")));
    case "custom": return chaptersOf(named(...books));
  }
};

const built = new Map<string, Chapter[]>();

/** Every chapter of a Bible plan, in reading order. */
export const planChapters = (scope: BibleScope, books: readonly string[] = []): Chapter[] => {
  if (scope === "custom") return buildChapters(scope, books);
  let chapters = built.get(scope);
  if (!chapters) built.set(scope, (chapters = buildChapters(scope, [])));
  return chapters;
};

/** How long each part takes to read, compared with the others. Pages are all alike. */
const weightsOf = (plan: ReadingPlan) =>
  plan.kind === "bible" ? planChapters(plan.scope ?? "whole", plan.books).map((chapter) => chapter.verses) : Array<number>(plan.total).fill(1);

/**
 * Shares what is left over a number of days and returns where each day ends.
 * Long chapters count for more, so the days take about the same time. When
 * there are more days than parts, some days have nothing to read.
 */
export const spread = (weights: readonly number[], from: number, days: number): number[] => {
  const left = weights.length - from;
  if (days > left) return Array.from({ length: days }, (_, day) => from + Math.ceil((left * (day + 1)) / days));

  const all = weights.slice(from).reduce((sum, weight) => sum + weight, 0);
  const ends: number[] = [];
  let end = from;
  let read = 0;
  for (let day = 1; day <= days; day += 1) {
    const target = (all * day) / days;
    const latest = weights.length - (days - day);
    // At least one part a day, then more for as long as that brings the day closer to its share.
    do {
      read += weights[end];
      end += 1;
    } while (end < latest && read + weights[end] / 2 <= target);
    ends.push(end);
  }
  ends[days - 1] = weights.length;
  return ends;
};

/** Where the member stood before today's reading. */
export const startOfDay = (plan: ReadingPlan, today: string) =>
  plan.day_start?.day === today ? plan.day_start.position : plan.position;

export interface PlanDay {
  day: string;
  from: number;
  to: number;
}

/**
 * The reading for today and every day after it. Someone who missed days gets
 * what is left shared out again, so the plan still finishes on time.
 */
export const planDays = (plan: ReadingPlan, today: string): PlanDay[] => {
  const weights = weightsOf(plan);
  const start = startOfDay(plan, today);
  const first = plan.anchor.day > today ? plan.anchor.day : today;
  const list = (ends: number[]) => {
    let from = start;
    return ends.map((end, index) => {
      const to = Math.max(from, end);
      const item = { day: addDays(first, index), from, to };
      from = to;
      return item;
    });
  };

  const left = daysBetween(first, plan.end_day) + 1;
  // The finish date has passed: carry on at the plan's own pace.
  if (left < 1) {
    const pace = plan.total / Math.max(1, daysBetween(plan.start_day, plan.end_day) + 1);
    return list(spread(weights, start, Math.max(1, Math.ceil((plan.total - start) / pace))));
  }

  const passed = daysBetween(plan.anchor.day, first);
  const ends = spread(weights, plan.anchor.position, passed + left);
  const expected = passed > 0 ? ends[passed - 1] : plan.anchor.position;
  return list(start < expected ? spread(weights, start, left) : ends.slice(passed));
};

export const isActive = (plan: ReadingPlan) => plan.position < plan.total && !plan.stopped_at;

/** True when reaching this position finishes today's reading, which asks for a note. */
export const finishesToday = (plan: ReadingPlan, today: string, position: number) => {
  const { from, to } = planDays(plan, today)[0];
  return to > from && plan.position < to && position >= to;
};

export type PlanStatus = "waiting" | "reading" | "rest" | "done-today" | "late" | "finished";

export const planStatus = (plan: ReadingPlan, today: string, reading: PlanDay | undefined): PlanStatus => {
  if (plan.position >= plan.total) return "finished";
  if (plan.anchor.day > today) return "waiting";
  if (reading && plan.position < reading.to) return today > plan.end_day ? "late" : "reading";
  return reading && reading.to === reading.from && plan.position === reading.from ? "rest" : "done-today";
};

/** "Genesis 48 to 50, Exodus 1" for a Bible plan, "Pages 11 to 20" for a book. */
export const describeReading = (plan: ReadingPlan, from: number, to: number) => {
  if (to <= from) return "Nothing to read";
  if (plan.kind === "book") return to - from === 1 ? `Page ${to}` : `Pages ${from + 1} to ${to}`;
  const runs: { name: string; first: number; last: number }[] = [];
  for (const { book, chapter } of planChapters(plan.scope ?? "whole", plan.books).slice(from, to)) {
    const run = runs.find((item) => item.name === book.name && item.last === chapter - 1);
    if (run) run.last = chapter;
    else runs.push({ name: book.name, first: chapter, last: chapter });
  }
  return runs.map(({ name, first, last }) => (first === last ? `${name} ${first}` : `${name} ${first} to ${last}`)).join(", ");
};

export const LENGTH_UNITS = ["days", "weeks", "months", "years"] as const;
export type LengthUnit = (typeof LENGTH_UNITS)[number];

/** The last day of a plan that starts on a day and lasts this long. A year from 1 January ends on 31 December. */
export const finishDay = (start: string, count: number, unit: LengthUnit) => {
  if (unit === "days" || unit === "weeks") return addDays(start, count * (unit === "weeks" ? 7 : 1) - 1);
  const [year, month, day] = start.split("-").map(Number);
  const months = month - 1 + count * (unit === "years" ? 12 : 1);
  // From 31 January, a month later is the last day of February.
  const lastOfMonth = new Date(Date.UTC(year, months + 1, 0)).getUTCDate();
  return addDays(new Date(Date.UTC(year, months, Math.min(day, lastOfMonth))).toISOString().slice(0, 10), -1);
};

/** "About 3 chapters a day", for what is left over a number of days. */
export const describePace = (kind: PlanKind, left: number, days: number) => {
  const [one, many] = kind === "bible" ? ["chapter", "chapters"] : ["page", "pages"];
  if (days > left) return `A ${one} ${days > left * 2 ? "every few days" : "on most days"}`;
  const pace = Math.round(left / days);
  return `About ${pace} ${pace === 1 ? one : many} a day`;
};
