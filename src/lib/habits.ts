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

/**
 * Every member keeps these. They can be raised but not removed, and never go
 * below these goals.
 */
export const CORE_HABITS: Habit[] = [
  { key: "bible", name: "Bible reading", unit: "chapters", goal: 3, every: "day" },
  { key: "prayer", name: "Prayer", unit: "minutes", goal: 30, every: "day" },
  { key: "confession", name: "Confession", unit: "times", goal: 2, every: "day" },
  { key: "books", name: "Book reading", unit: "pages", goal: 10, every: "day" },
  { key: "building", name: "Building wealth", unit: "minutes", goal: 60, every: "day" },
  { key: "giving", name: "Giving", unit: "times", goal: 1, every: "week" },
  { key: "saving", name: "Saving and investing", unit: "times", goal: 1, every: "week" },
];

export const MORE_HABITS: Habit[] = [
  { key: "soul-winning", name: "Soul winning", unit: "people", goal: 1, every: "week" },
  { key: "tongues", name: "Praying in tongues", unit: "minutes", goal: 15, every: "day" },
  { key: "exercise", name: "Exercise", unit: "minutes", goal: 20, every: "day" },
  { key: "fasting", name: "Fasting", unit: "times", goal: 1, every: "week" },
  { key: "fellowship", name: "Fellowship", unit: "times", goal: 1, every: "week" },
];

export const isCore = (key: string) => CORE_HABITS.some((habit) => habit.key === key);

/** The lowest goals the super admin set for one member, in place of the usual ones. */
export type LeastGoals = Record<string, number>;

export const leastGoal = (habit: Habit, least: LeastGoals) => least[habit.key] ?? habit.goal;

/** The member's habits with every core habit in place, at its lowest goal or above. */
export const withCore = (habits: Habit[], least: LeastGoals = {}): Habit[] => [
  ...CORE_HABITS.map((core) => ({ ...core, goal: Math.max(leastGoal(core, least), habits.find((habit) => habit.key === core.key && habit.unit === core.unit)?.goal ?? 0) })),
  ...habits.filter((habit) => !isCore(habit.key)),
];

/** Days a member waits between two changes that make the habits easier. */
export const EASIER_AFTER_DAYS = 30;

/** True when a change lowers a goal, or removes or loosens a habit. */
export const isEasier = (before: Habit[], after: Habit[]) =>
  before.some((old) => {
    const next = after.find((habit) => habit.key === old.key);
    return !next || next.unit !== old.unit || next.goal < old.goal || (old.every === "day" && next.every === "week");
  });

export const HABIT_LIMITS = { habits: 16, name: 40, goal: 1000, count: 5000 } as const;

/** What reading plans fill in by themselves. */
export const PLAN_HABITS = {
  bible: { key: "bible", unit: "chapters" },
  book: { key: "books", unit: "pages" },
} as const;

/** What the Daily Walk fills in by itself, for habits counted in times. */
const WALK_HABITS: Record<string, DailyStep | undefined> = { confession: "confess" };

/**
 * What the super admin decided about a missed day after reading the reason. The next day stays closed while it is
 * "waiting". "restored" gives the streak back as it was, and "reset" leaves it at zero.
 */
export type Verdict = "waiting" | "restored" | "reset";

export interface TrackerDay {
  /** What the member entered. */
  counts: Record<string, number>;
  /** What each reading plan added, and whether the day's part of the plan was finished. */
  plans: Record<string, { habit: string; count: number; done?: boolean }>;
  /** Steps finished in the Daily Walk. */
  walk: DailyStep[];
  /** Gifts and savings written in the money record. */
  money: Record<string, number>;
  /** What the member wrote about this day after missing part of it. */
  review: string | null;
  /** Missing on days without a reason, and on reasons from before the super admin had to approve them. */
  verdict?: Verdict | null;
  /** The day the super admin decided. The member could do nothing on the days in between. */
  decided_on?: string | null;
  /** The goals as they were on that day, so that a new goal does not change the past. */
  goals: Record<string, Pick<Habit, "unit" | "goal">>;
}

/** What a member signs before they start. It lasts a year. */
export interface Commitment {
  name: string;
  why: string;
  /** What they want to be worth, in dollars, a year after signing. */
  goal_usd: number;
  signed_day: string;
}

export const COMMITMENT_DAYS = 365;

export interface Tracker {
  commitment: Commitment | null;
  habits: Habit[];
  least: LeastGoals;
  /** From this day the habits may be made easier. */
  easier_from: string | null;
  days: Record<string, TrackerDay>;
}

/** What a day already has from reading plans, the Daily Walk and the money record. */
export const autoCount = (day: TrackerDay | undefined, habit: Habit) => {
  if (!day) return 0;
  const planUnit = Object.values(PLAN_HABITS).find((item) => item.key === habit.key)?.unit;
  const fromPlans =
    planUnit === habit.unit
      ? Object.values(day.plans).reduce((sum, plan) => sum + (plan.habit === habit.key ? plan.count : 0), 0)
      : 0;
  const step = WALK_HABITS[habit.key];
  if (habit.unit !== "times") return fromPlans;
  return fromPlans + (step && day.walk.includes(step) ? 1 : 0) + (day.money[habit.key] ?? 0);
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

/** A finished day of a reading plan is enough, even when its chapters are few and long. */
const isPlanDone = (tracker: Tracker, habit: Habit, day: string) =>
  habit.every === "day" && Object.values(tracker.days[day]?.plans ?? {}).some((plan) => plan.habit === habit.key && plan.done);

export const isHabitDone = (tracker: Tracker, habit: Habit, day: string) =>
  isPlanDone(tracker, habit, day) ||
  periodCount(tracker, habit, day) >= (habit.every === "day" ? habitOn(tracker, habit, day).goal : habit.goal);

/** How much of the day's habits were finished, from 0 to 1. Weekly habits are left out. */
export const dayShare = (tracker: Tracker, day: string) => {
  const daily = tracker.habits.filter((habit) => habit.every === "day");
  if (daily.length === 0) return 0;
  return daily.filter((habit) => isHabitDone(tracker, habit, day)).length / daily.length;
};

const isFullDay = (tracker: Tracker, day: string) => dayShare(tracker, day) === 1;

const firstDay = (tracker: Tracker) => Object.keys(tracker.days).reduce((first, day) => (day < first ? day : first), "9999");

/** The missed days in a row that end on this one, latest first. A streak that was reset stays reset. */
export const missedRun = (tracker: Tracker, day: string) => {
  const first = firstDay(tracker);
  const run: string[] = [];
  for (let missed = day; missed >= first && !isFullDay(tracker, missed) && (missed === day || tracker.days[missed]?.verdict !== "reset"); missed = addDays(missed, -1)) run.push(missed);
  return run;
};

/** Days that neither add to a streak nor break it: those that were restored, and those spent waiting for a decision. */
const passedDays = (tracker: Tracker, today: string) => {
  const passed = new Set<string>();
  for (const [day, { verdict, decided_on }] of Object.entries(tracker.days)) {
    if (!verdict) continue;
    if (verdict === "restored") missedRun(tracker, day).forEach((missed) => passed.add(missed));
    const opened = verdict === "waiting" ? today : decided_on ?? day;
    for (let held = addDays(day, 1); held < opened && held < today; held = addDays(held, 1)) passed.add(held);
  }
  return passed;
};

const countBack = (tracker: Tracker, today: string, back: number, isDone: (day: string) => boolean) => {
  const passed = back === -1 ? passedDays(tracker, today) : null;
  let day = isDone(today) ? today : addDays(today, back);
  let count = 0;
  while (isDone(day) || passed?.has(day)) {
    if (isDone(day)) count += 1;
    day = addDays(day, back);
  }
  return count;
};

/** Days or weeks in a row, ending now, or one before if this one is not finished yet. */
export const habitStreak = (tracker: Tracker, habit: Habit, today: string) =>
  countBack(tracker, today, habit.every === "day" ? -1 : -7, (day) => isHabitDone(tracker, habit, day));

/** Days in a row with every daily habit finished. One missed day takes it back to nothing, unless the super admin restores it. */
export const fullDays = (tracker: Tracker, today: string) => countBack(tracker, today, -1, (day) => isFullDay(tracker, day));

/** What the streak would be with this missed day restored. */
export const restoredDays = (tracker: Tracker, day: string, today: string) =>
  fullDays({ ...tracker, days: { ...tracker.days, [day]: { ...tracker.days[day], verdict: "restored", decided_on: today } } }, today);

export const RANKS = [
  { days: 0, name: "Starter" },
  { days: 7, name: "Faithful" },
  { days: 21, name: "Disciplined" },
  { days: 40, name: "Tested" },
  { days: 90, name: "Builder" },
  { days: 180, name: "Pillar" },
  { days: 365, name: "Billionaire for Christ" },
] as const;

export const rankAt = (days: number) => {
  const index = RANKS.findLastIndex((rank) => days >= rank.days);
  return { rank: RANKS[index], next: RANKS[index + 1] ?? null };
};

/** The missed day whose reason the super admin has not decided on yet. Today stays closed until then. */
export const waitingDay = (tracker: Tracker, today: string) =>
  Object.keys(tracker.days).filter((day) => day < today && tracker.days[day].verdict === "waiting").sort()[0] ?? null;

/** Yesterday, when it was missed and the member has not yet written why. Nobody answers for a day spent waiting. */
export const dayToAnswerFor = (tracker: Tracker, today: string) => {
  const yesterday = addDays(today, -1);
  if (waitingDay(tracker, today) || passedDays(tracker, today).has(yesterday)) return null;
  const isOwed = tracker.commitment && yesterday >= tracker.commitment.signed_day && !isFullDay(tracker, yesterday) && !tracker.days[yesterday]?.review;
  return isOwed ? yesterday : null;
};

/** Nothing can be done today before a missed day is answered for and decided on. */
export const isClosed = (tracker: Tracker, today: string) => waitingDay(tracker, today) !== null || dayToAnswerFor(tracker, today) !== null;

export const isCommitted = (tracker: Tracker, today: string) =>
  tracker.commitment !== null && addDays(tracker.commitment.signed_day, COMMITMENT_DAYS) > today;

export const describeCount = (count: number, unit: HabitUnit) => `${count} ${count === 1 ? HABIT_UNITS[unit].one : HABIT_UNITS[unit].many}`;
