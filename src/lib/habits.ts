import type { DailyStep } from "@/lib/dailyWalk";
import { addDays, weekStart } from "@/lib/dates";

export const HABIT_UNITS = {
  times: { one: "time", many: "times", step: 1 },
  minutes: { one: "minute", many: "minutes", step: 5 },
  chapters: { one: "chapter", many: "chapters", step: 1 },
  pages: { one: "page", many: "pages", step: 5 },
  people: { one: "person", many: "people", step: 1 },
} as const;
export type HabitUnit = keyof typeof HABIT_UNITS;

export interface Habit {
  key: string;
  name: string;
  unit: HabitUnit;
  goal: number;
  every: "day" | "week";
}

export const DEFAULT_HABITS: Habit[] = [
  { key: "bible", name: "Bible reading", unit: "chapters", goal: 1, every: "day" },
  { key: "books", name: "Book reading", unit: "pages", goal: 10, every: "day" },
  { key: "prayer", name: "Prayer", unit: "times", goal: 1, every: "day" },
  { key: "confession", name: "Confession", unit: "times", goal: 1, every: "day" },
];

export const MORE_HABITS: Habit[] = [
  { key: "tongues", name: "Praying in tongues", unit: "minutes", goal: 15, every: "day" },
  { key: "soul-winning", name: "Soul winning", unit: "people", goal: 1, every: "week" },
  { key: "fasting", name: "Fasting", unit: "times", goal: 1, every: "week" },
  { key: "giving", name: "Giving", unit: "times", goal: 1, every: "week" },
  { key: "saving", name: "Saving money", unit: "times", goal: 1, every: "week" },
  { key: "fellowship", name: "Fellowship", unit: "times", goal: 1, every: "week" },
];

export const HABIT_LIMITS = { habits: 16, name: 40, goal: 1000, count: 5000 } as const;

/** What reading plans fill in by themselves. */
export const PLAN_HABITS = {
  bible: { key: "bible", unit: "chapters" },
  book: { key: "books", unit: "pages" },
} as const;

/** What the Daily Walk fills in by itself, for habits counted in times. */
const WALK_HABITS: Record<string, DailyStep | undefined> = { prayer: "pray", confession: "confess" };

export interface TrackerDay {
  /** What the member entered. */
  counts: Record<string, number>;
  /** What each reading plan added. */
  plans: Record<string, { habit: string; count: number }>;
  /** Steps finished in the Daily Walk. */
  walk: DailyStep[];
  /** The goals as they were on that day, so that a new goal does not change the past. */
  goals: Record<string, Pick<Habit, "unit" | "goal">>;
}

export interface Tracker {
  habits: Habit[];
  days: Record<string, TrackerDay>;
}

/** What a day already has from reading plans and the Daily Walk. */
export const autoCount = (day: TrackerDay | undefined, habit: Habit) => {
  if (!day) return 0;
  const planUnit = Object.values(PLAN_HABITS).find((item) => item.key === habit.key)?.unit;
  const fromPlans =
    planUnit === habit.unit
      ? Object.values(day.plans).reduce((sum, plan) => sum + (plan.habit === habit.key ? plan.count : 0), 0)
      : 0;
  const step = WALK_HABITS[habit.key];
  return fromPlans + (step && habit.unit === "times" && day.walk.includes(step) ? 1 : 0);
};

/** The habit with the goal it had on that day. */
const habitOn = (tracker: Tracker, habit: Habit, day: string): Habit => ({ ...habit, ...tracker.days[day]?.goals[habit.key] });

export const dayCount = (tracker: Tracker, habit: Habit, day: string) => {
  const found = tracker.days[day];
  return found ? (found.counts[habit.key] ?? 0) + autoCount(found, habitOn(tracker, habit, day)) : 0;
};

const weekDays = (day: string) => Array.from({ length: 7 }, (_, index) => addDays(weekStart(day), index));

/** The total for the habit's own period: that day, or the week it is in. */
export const periodCount = (tracker: Tracker, habit: Habit, day: string) =>
  habit.every === "day"
    ? dayCount(tracker, habit, day)
    : weekDays(day).reduce((sum, item) => sum + dayCount(tracker, habit, item), 0);

export const isHabitDone = (tracker: Tracker, habit: Habit, day: string) =>
  periodCount(tracker, habit, day) >= (habit.every === "day" ? habitOn(tracker, habit, day).goal : habit.goal);

/** Days or weeks in a row, ending now, or one before if this one is not finished yet. */
export const habitStreak = (tracker: Tracker, habit: Habit, today: string) => {
  const back = habit.every === "day" ? -1 : -7;
  let day = isHabitDone(tracker, habit, today) ? today : addDays(today, back);
  let streak = 0;
  while (isHabitDone(tracker, habit, day)) {
    streak += 1;
    day = addDays(day, back);
  }
  return streak;
};

/** How much of the day's habits were finished, from 0 to 1. Weekly habits are left out. */
export const dayShare = (tracker: Tracker, day: string) => {
  const daily = tracker.habits.filter((habit) => habit.every === "day");
  if (daily.length === 0) return 0;
  return daily.filter((habit) => isHabitDone(tracker, habit, day)).length / daily.length;
};

export const describeCount = (count: number, unit: HabitUnit) => `${count} ${count === 1 ? HABIT_UNITS[unit].one : HABIT_UNITS[unit].many}`;
