import { addDays, weekStart } from "@/lib/dates";
import { clearedDays, dayCount, describeCount, HABIT_UNITS, inStreak, isHabitDone, periodCount, periodEnd, periodStart, PERIOD_WORDS, type Habit, type HabitUnit, type Tracker } from "@/lib/habits";

/*
 * Reads a billionaire's own record and finds what they keep, what they struggle with and how. From that it lays out a
 * day that fits them. The least for each habit never changes here: only when and in how many parts it is done.
 */

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
const weekdayOf = (day: string) => (new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7;

const daysFrom = (from: string, to: string) => {
  const days: string[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) days.push(day);
  return days;
};

export interface HabitSpan extends Habit {
  /** Everything recorded in the span. */
  total: number;
  /** Days on which it was finished, or weeks for a weekly habit. */
  done: number;
  /** Days or weeks it could have been finished on. Today only counts as missed once it is over. */
  of: number;
}

/** What was done of every habit from one day to another. */
export const habitSpans = (tracker: Tracker, from: string, to: string, today: string): HabitSpan[] => {
  const signed = tracker.commitment?.signed_day ?? today;
  const last = to < today ? to : today;
  const cleared = clearedDays(tracker, today);
  const days = daysFrom(from > signed ? from : signed, last);
  return tracker.habits.map((habit) => {
    if (habit.every !== "day") {
      const periods = [...new Set(days.map((day) => periodStart(habit.every, day)))];
      const over = periods.filter((start) => periods.length === 1 || periodEnd(habit.every, start) < today || isHabitDone(tracker, habit, start));
      const total = periods.length === 1 ? periodCount(tracker, habit, periods[0]) : days.reduce((sum, day) => sum + dayCount(tracker, habit, day), 0);
      return { ...habit, total, done: over.filter((start) => isHabitDone(tracker, habit, start)).length, of: over.length };
    }
    const counted = days.filter((day) => !cleared.has(day) && (from === to || day < today || isHabitDone(tracker, habit, day)));
    return { ...habit, total: days.reduce((sum, day) => sum + dayCount(tracker, habit, day), 0), done: counted.filter((day) => isHabitDone(tracker, habit, day)).length, of: counted.length };
  });
};

/** How much of the daily habits of the streak was finished, from 0 to 1. Null when there was no day to do them on. */
export const spanShare = (spans: HabitSpan[]) => {
  const daily = spans.filter(inStreak);
  const of = daily.reduce((sum, span) => sum + span.of, 0);
  return of === 0 ? null : daily.reduce((sum, span) => sum + span.done, 0) / of;
};

/** The days looked at, up to yesterday, so that the suggested day does not change while it is being lived. */
const DAYS_STUDIED = 28;
/** Fewer days than this say nothing about a person yet. */
const LEAST_DAYS = 3;
const STRUGGLING_BELOW = 0.6;
const STRONG_FROM = 0.85;
const LATE_HOUR = 21;

export type Standing = "new" | "strong" | "steady" | "struggling";
/** Why a habit is missed: on one weekday, left until late, begun but not finished, or not begun. */
export type Struggle = "weekday" | "late" | "short" | "skipped" | "weekly";

export interface HabitPattern {
  habit: Habit;
  standing: Standing;
  struggle: Struggle | null;
  /** Finished in the last seven days, and in all the days studied. For a weekly habit these are weeks. */
  week: { done: number; of: number };
  month: { done: number; of: number };
  /** The usual amount on days it was begun but not finished. */
  usual: number;
  /** The weekday it is missed on most, when that stands out. */
  weakDay: number | null;
  /** The hour it is usually recorded at. */
  hour: number | null;
}

const share = ({ done, of }: { done: number; of: number }) => (of === 0 ? 0 : done / of);
const middle = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? null;

const studyDaily = (tracker: Tracker, habit: Habit, days: string[], today: string): HabitPattern => {
  const isDone = (day: string) => isHabitDone(tracker, habit, day);
  const count = (among: string[]) => ({ done: among.filter(isDone).length, of: among.length });
  const month = count(days);
  const week = count(days.filter((day) => day >= addDays(today, -7)));
  const missed = days.filter((day) => !isDone(day));
  const begun = missed.map((day) => dayCount(tracker, habit, day)).filter((amount) => amount > 0);
  const usual = begun.length ? Math.round(begun.reduce((sum, amount) => sum + amount, 0) / begun.length) : 0;
  const hours = days.flatMap((day) => tracker.days[day]?.hours?.[habit.key] ?? []);
  const hour = hours.length >= LEAST_DAYS ? middle(hours) : null;

  const weakDay = WEEKDAYS.findIndex((_, weekday) => {
    const [on, off] = [count(days.filter((day) => weekdayOf(day) === weekday)), count(days.filter((day) => weekdayOf(day) !== weekday))];
    return on.of >= 2 && share(on) <= 0.34 && off.of >= 6 && share(off) >= 0.75;
  });
  const struggling = share(month) < STRUGGLING_BELOW || (week.of >= 4 && share(week) < 0.5);
  const standing: Standing = days.length < LEAST_DAYS ? "new" : struggling ? "struggling" : share(month) >= STRONG_FROM ? "strong" : "steady";
  const struggle: Struggle | null =
    standing === "new" ? null
    : weakDay >= 0 ? "weekday"
    : standing !== "struggling" ? null
    : hour !== null && hour >= LATE_HOUR ? "late"
    : begun.length * 2 >= missed.length ? "short"
    : "skipped";
  return { habit, standing, struggle, week, month, usual, weakDay: weakDay >= 0 ? weakDay : null, hour };
};

const studyWeekly = (tracker: Tracker, habit: Habit, days: string[], today: string): HabitPattern => {
  // Only whole weeks or months, so nobody is judged for the one they signed in or the one under way.
  const weeks = [...new Set(days.map((day) => periodStart(habit.every, day)))].filter((start) => start >= days[0] && periodEnd(habit.every, start) < today);
  const count = (among: string[]) => ({ done: among.filter((week) => isHabitDone(tracker, habit, week)).length, of: among.length });
  const month = count(weeks);
  const standing: Standing = weeks.length === 0 ? "new" : share(month) < STRUGGLING_BELOW ? "struggling" : share(month) >= STRONG_FROM ? "strong" : "steady";
  return { habit, standing, struggle: standing === "struggling" ? "weekly" : null, week: count(weeks.slice(-1)), month, usual: 0, weakDay: null, hour: null };
};

export const SLOTS = ["Morning", "Afternoon", "Evening"] as const;
type Slot = 0 | 1 | 2;

export interface PatternItem {
  key: string;
  name: string;
  unit: HabitUnit;
  amount: number;
  /** What the day's count is once this part is finished. */
  upTo: number;
  /** This part was placed or cut to help with a struggle. */
  changed: boolean;
}

export interface Suggestion {
  key: string;
  name: string;
  /** What the record shows. */
  seen: string;
  advice: string;
}

export interface Report {
  habits: HabitPattern[];
  /** The struggle that cost the most days, to begin with. */
  focus: string | null;
  suggestions: Suggestion[];
  /** One list for each of SLOTS. */
  day: PatternItem[][];
  /** Weekly habits with the weekday to do each on. */
  week: { key: string; name: string; weekday: number }[];
  /** True until there are enough days to learn from. */
  learning: boolean;
}

const USUAL_SLOT: Record<string, Slot> = { bible: 0, prayer: 0, exercise: 0, building: 1, books: 2 };
const slotOf = ({ habit, hour }: HabitPattern): Slot => (hour === null ? USUAL_SLOT[habit.key] ?? 2 : hour < 12 ? 0 : hour < 17 ? 1 : 2);

/** Shares an amount over some parts, in steps that are easy to keep. The first parts take what does not share out evenly. */
const cut = (goal: number, wanted: number, unit: HabitUnit) => {
  const step = HABIT_UNITS[unit].step;
  const steps = Math.floor(goal / step);
  const parts = Math.max(1, Math.min(wanted, steps));
  const amounts = Array.from({ length: parts }, (_, index) => (Math.floor(steps / parts) + (index < steps % parts ? 1 : 0)) * step);
  amounts[0] += goal - steps * step;
  return amounts;
};

const joined = (parts: string[]) => (parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`);

/** Where the parts of one daily habit go, and what to say about it. */
const place = (pattern: HabitPattern, anchor: HabitPattern | null): { parts: [Slot, number][]; advice: string | null } => {
  const { habit, struggle, usual, weakDay } = pattern;
  const { goal, unit } = habit;
  const spread = (wanted: number): [Slot, number][] => {
    const amounts = cut(goal, wanted, unit);
    const slots: Slot[] = amounts.length === 1 ? [0] : amounts.length === 2 ? [0, 2] : [0, 1, 2];
    return amounts.map((amount, index) => [slots[index], amount]);
  };
  const told = (parts: [Slot, number][]) => joined(parts.map(([slot, amount]) => `${describeCount(amount, unit)} in the ${SLOTS[slot].toLowerCase()}`));
  // Confessions are said morning and evening from the start.
  const kept: [Slot, number][] = habit.key === "confession" ? spread(2) : [[slotOf(pattern), goal]];
  switch (struggle) {
    case "weekday":
      return { parts: kept, advice: `${WEEKDAYS[weakDay!]} is the day it slips. Do it first thing that morning, before anything else begins, and plan for it the night before.` };
    case "late": {
      const parts = spread(goal >= 2 * HABIT_UNITS[unit].step ? 2 : 1);
      return { parts, advice: `It is usually left until after 9 pm, when the day is nearly over. Begin early: ${told(parts)}.` };
    }
    case "short": {
      const parts = spread(Math.min(3, Math.max(2, Math.ceil(goal / Math.max(usual, 1)))));
      return parts.length === 1
        ? { parts, advice: "Do it in the morning, before the day fills up." }
        : { parts, advice: `You begin, and usually reach ${describeCount(usual, unit)} of ${goal}. Don't try to do it all at once: ${told(parts)}.` };
    }
    case "skipped": {
      const first: Slot = anchor ? slotOf(anchor) : 0;
      const amounts = cut(goal, 2, unit);
      const parts: [Slot, number][] = amounts.map((amount, index) => [index === 0 ? first : first === 2 ? 0 : 2, amount]);
      const start = anchor ? `Do it right after ${anchor.habit.name}, which you already keep` : "Do it as soon as you wake, before you open your phone for anything else";
      return { parts: parts.sort(([a], [b]) => a - b), advice: `Most days it is not begun. ${start}. ${parts.length > 1 ? `Take it in two parts: ${told(parts)}.` : ""}`.trim() };
    }
    default:
      return { parts: kept, advice: null };
  }
};

const WEEKLY_DAY: Record<string, number> = { giving: 6, fellowship: 6, saving: 4 };

const seenOf = ({ habit, week, month }: HabitPattern) => {
  const { one, many } = PERIOD_WORDS[habit.every];
  if (habit.every !== "day") return `Finished in ${month.done} of the last ${month.of} ${month.of === 1 ? one : many}.`;
  return month.of > week.of ? `Finished on ${week.done} of the last ${week.of} days, and ${month.done} of the last ${month.of}.` : `Finished on ${month.done} of the last ${month.of} days.`;
};

/** Studies the last four weeks and suggests a day that fits this person. */
export const studyPattern = (tracker: Tracker, today: string): Report => {
  const signed = tracker.commitment?.signed_day ?? today;
  const first = [addDays(today, -DAYS_STUDIED), signed].sort()[1];
  const cleared = clearedDays(tracker, today);
  const days = daysFrom(first, addDays(today, -1)).filter((day) => !cleared.has(day));
  const habits = tracker.habits.map((habit) => (habit.every === "day" ? studyDaily : studyWeekly)(tracker, habit, days, today));
  const daily = habits.filter(({ habit }) => habit.every === "day");
  const streakHabits = daily.filter(({ habit }) => inStreak(habit));
  const learning = days.length < LEAST_DAYS;

  const anchor = streakHabits.filter(({ standing }) => standing === "strong").sort((a, b) => share(b.month) - share(a.month))[0] ?? null;
  const missedDays = ({ month }: HabitPattern) => month.of - month.done;
  const focus = streakHabits.filter(({ standing }) => standing === "struggling").sort((a, b) => missedDays(b) - missedDays(a))[0]?.habit.key ?? null;

  const day: PatternItem[][] = SLOTS.map(() => []);
  const suggestions: Suggestion[] = [];
  for (const pattern of daily) {
    const { habit } = pattern;
    const { parts, advice } = place(pattern, anchor);
    let upTo = 0;
    for (const [slot, amount] of parts) {
      upTo += amount;
      day[slot].push({ key: habit.key, name: habit.name, unit: habit.unit, amount, upTo, changed: advice !== null && pattern.struggle !== "weekday" });
    }
    if (advice) suggestions.push({ key: habit.key, name: habit.name, seen: seenOf(pattern), advice });
  }

  const week = habits.filter(({ habit }) => habit.every === "week").map((pattern) => {
    const { habit } = pattern;
    const usual = WEEKDAYS.map((_, weekday) => days.filter((item) => weekdayOf(item) === weekday && dayCount(tracker, habit, item) > 0).length);
    const most = Math.max(...usual);
    const weekday = most >= 2 ? usual.indexOf(most) : WEEKLY_DAY[habit.key] ?? 5;
    if (pattern.struggle) suggestions.push({ key: habit.key, name: habit.name, seen: seenOf(pattern), advice: `Give it a fixed day. ${WEEKDAYS[weekday]} ${most >= 2 ? "is when you have done it most" : "is a good day to begin with"}, so keep that day for it every week.` });
    return { key: habit.key, name: habit.name, weekday };
  });
  for (const pattern of habits.filter(({ habit, struggle }) => habit.every === "month" && struggle)) {
    const { habit } = pattern;
    suggestions.push({ key: habit.key, name: habit.name, seen: seenOf(pattern), advice: "Give it a fixed day each month, such as the day your income comes in, and write it down that same day." });
  }

  // Someone who keeps everything is shown the next step up.
  if (days.length >= 14 && streakHabits.length > 0 && streakHabits.every(({ standing }) => standing === "strong") && suggestions.length === 0) {
    const perDay = ({ habit }: HabitPattern) => days.reduce((sum, item) => sum + dayCount(tracker, habit, item), 0) / days.length / habit.goal;
    const best = [...streakHabits].sort((a, b) => perDay(b) - perDay(a))[0];
    const { habit } = best;
    suggestions.push({ key: habit.key, name: habit.name, seen: seenOf(best), advice: `You keep every habit, so it is time to grow. Raise this one from ${habit.goal} to ${describeCount(habit.goal + HABIT_UNITS[habit.unit].step, habit.unit)} a day.` });
  }
  suggestions.sort((a, b) => Number(b.key === focus) - Number(a.key === focus));
  return { habits, focus, suggestions, day, week, learning };
};

export type SpanKind = "day" | "week" | "month";

/** The day, week or month that a day is in. */
export const spanAround = (kind: SpanKind, day: string): { from: string; to: string } => {
  if (kind === "day") return { from: day, to: day };
  if (kind === "week") return { from: weekStart(day), to: addDays(weekStart(day), 6) };
  const from = `${day.slice(0, 7)}-01`;
  return { from, to: addDays(`${addDays(from, 31).slice(0, 7)}-01`, -1) };
};

/** One billionaire in the leaders' report. */
export interface ReportLine {
  id: string;
  name: string;
  photo: string | null;
  signed: boolean;
  full_days: number;
  spans: HabitSpan[];
  /** Names of the habits they struggle with, the one to begin with first. */
  struggles: string[];
}
