import { CONFESS_TIMES, type DailyStep } from "@/lib/dailyWalk";
import { addDays, weekStart } from "@/lib/dates";
import { lastDayOfSeason, seasonOn, type Season } from "@/lib/seasons";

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
  every: Every;
}

export const PERIODS = ["day", "week", "month"] as const;
export type Every = (typeof PERIODS)[number];

/** Words for each period, as in "a week", "this week" and "3 weeks in a row". */
export const PERIOD_WORDS: Record<Every, { one: string; many: string; adverb: string }> = {
  day: { one: "day", many: "days", adverb: "daily" },
  week: { one: "week", many: "weeks", adverb: "weekly" },
  month: { one: "month", many: "months", adverb: "monthly" },
};

/** The first day of the day, week (from Monday) or month that a day is in. */
export const periodStart = (every: Every, day: string) =>
  every === "day" ? day : every === "week" ? weekStart(day) : `${day.slice(0, 7)}-01`;

/** The last day of the period that a day is in. */
export const periodEnd = (every: Every, day: string) =>
  every === "day" ? day : every === "week" ? addDays(weekStart(day), 6) : addDays(`${addDays(`${day.slice(0, 7)}-01`, 31).slice(0, 7)}-01`, -1);

/** Every day of the period that a day is in. */
export const periodDays = (every: Every, day: string) => {
  const days: string[] = [];
  for (let item = periodStart(every, day), last = periodEnd(every, day); item <= last; item = addDays(item, 1)) days.push(item);
  return days;
};

/**
 * Money habits are tracked on their own: income, giving, saving and investing. Whether they are kept daily, weekly or
 * monthly, they never break or add to the daily streak, as Inventor asked on 2026-12-29.
 */
export const MONEY_HABIT_KEYS = ["income", "giving", "saving", "investing"] as const;
export const isMoneyHabit = (key: string) => (MONEY_HABIT_KEYS as readonly string[]).includes(key);

/** Only daily habits that are not about money count for the streak. Missing one takes the streak to zero. */
export const inStreak = (habit: Habit) => habit.every === "day" && !isMoneyHabit(habit.key);

/**
 * Every member keeps these. They can be raised but not removed, and never go
 * below these goals.
 */
export const CORE_HABITS: Habit[] = [
  { key: "bible", name: "Bible reading", unit: "chapters", goal: 3, every: "day" },
  { key: "prayer", name: "Prayer", unit: "minutes", goal: 30, every: "day" },
  // Two confessions a day, each said three times. Every time it is said counts.
  { key: "confession", name: "Confession", unit: "times", goal: 2 * CONFESS_TIMES, every: "day" },
  { key: "books", name: "Book reading", unit: "pages", goal: 10, every: "day" },
  { key: "building", name: "Building wealth", unit: "minutes", goal: 60, every: "day" },
  { key: "income", name: "Income", unit: "times", goal: 1, every: "month" },
  { key: "giving", name: "Giving", unit: "times", goal: 1, every: "week" },
  { key: "saving", name: "Saving", unit: "times", goal: 1, every: "week" },
  { key: "investing", name: "Investing", unit: "times", goal: 1, every: "week" },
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
  ...CORE_HABITS.map((core) => {
    const own = habits.find((habit) => habit.key === core.key && habit.unit === core.unit);
    // Each person chooses how often to keep a money habit. The others stay as they are for everyone.
    const every = isMoneyHabit(core.key) && own ? own.every : core.every;
    return { ...core, every, goal: Math.max(leastGoal(core, least), own?.goal ?? 0) };
  }),
  ...habits.filter((habit) => !isCore(habit.key)),
];

/** Days a member waits between two changes that make the habits easier. */
export const EASIER_AFTER_DAYS = 30;

/** True when a change lowers a goal, or removes or loosens a habit. How often a money habit is kept can always change. */
export const isEasier = (before: Habit[], after: Habit[]) =>
  before.some((old) => {
    const next = after.find((habit) => habit.key === old.key);
    const looser = next !== undefined && !isMoneyHabit(old.key) && PERIODS.indexOf(next.every) > PERIODS.indexOf(old.every);
    return !next || next.unit !== old.unit || next.goal < old.goal || looser;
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
 * What a missed day does to the streak. Once the reason is written it is "reset", which leaves the streak at zero.
 * The super admin may still change that: "restored" gives the streak back, and "cleared" also no longer shows the
 * day as missed. What the member recorded stays as it is in every case.
 */
export const DECISIONS = ["cleared", "restored", "reset"] as const;
export type Decision = (typeof DECISIONS)[number];

/** Everyone's streak started again from zero on this day, as the super admin asked. Records from before it stay. */
export const STREAKS_FROM = "2026-12-28";

export interface TrackerDay {
  /** What the member entered. */
  counts: Record<string, number>;
  /** What each reading plan added, and whether the day's part of the plan was finished. */
  plans: Record<string, { habit: string; count: number; done?: boolean }>;
  /** Steps finished in the Daily Walk. */
  walk: DailyStep[];
  /** Income, gifts, savings and investments written in the money record. */
  money: Record<string, number>;
  /** The hour in Nigeria, from 0 to 23, at which each habit was last recorded that day. Older days have none. */
  hours?: Record<string, number>;
  /** What the member wrote about this day after missing part of it. */
  review: string | null;
  /** Missing on days without a reason, and on the oldest reasons. */
  verdict?: Decision | null;
  /** Only on days from when the super admin had to approve a reason. The member could do nothing on the days in between. */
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
  /** The same for everyone, first to last, with those still to come. */
  seasons: Season[];
  /** The season this member launched into last. */
  launched: string | null;
  /** The days from which a leader made the streak start again, first to last. */
  streak_resets?: string[];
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
  // The Daily Walk confession is said three times before it is done.
  return fromPlans + (step && day.walk.includes(step) ? CONFESS_TIMES : 0) + (day.money[habit.key] ?? 0);
};

/** The habit with the goal it had on that day. */
const habitOn = (tracker: Tracker, habit: Habit, day: string): Habit => ({ ...habit, ...tracker.days[day]?.goals[habit.key] });

export const dayCount = (tracker: Tracker, habit: Habit, day: string) => {
  const found = tracker.days[day];
  return found ? (found.counts[habit.key] ?? 0) + autoCount(found, habitOn(tracker, habit, day)) : 0;
};

/** The total for the habit's own period: that day, or the week or month it is in. */
export const periodCount = (tracker: Tracker, habit: Habit, day: string) =>
  habit.every === "day"
    ? dayCount(tracker, habit, day)
    : periodDays(habit.every, day).reduce((sum, item) => sum + dayCount(tracker, habit, item), 0);

/** A finished day of a reading plan is enough, even when its chapters are few and long. */
const isPlanDone = (tracker: Tracker, habit: Habit, day: string) =>
  habit.every === "day" && Object.values(tracker.days[day]?.plans ?? {}).some((plan) => plan.habit === habit.key && plan.done);

export const isHabitDone = (tracker: Tracker, habit: Habit, day: string) =>
  isPlanDone(tracker, habit, day) ||
  periodCount(tracker, habit, day) >= (habit.every === "day" ? habitOn(tracker, habit, day).goal : habit.goal);

/** How much of the day's habits were finished, from 0 to 1. Weekly, monthly and money habits are left out. */
export const dayShare = (tracker: Tracker, day: string) => {
  const daily = tracker.habits.filter(inStreak);
  if (daily.length === 0) return 0;
  return daily.filter((habit) => isHabitDone(tracker, habit, day)).length / daily.length;
};

const isFullDay = (tracker: Tracker, day: string) => dayShare(tracker, day) === 1;

const firstDay = (tracker: Tracker) => Object.keys(tracker.days).reduce((first, day) => (day < first ? day : first), "9999");

/** The missed days in a row that end on this one, latest first. A streak that was reset stays reset. */
export const missedRun = (tracker: Tracker, day: string) => {
  const season = seasonOn(tracker.seasons, day)?.start_day ?? "";
  const first = [firstDay(tracker), season].sort()[1];
  const run: string[] = [];
  for (let missed = day; missed >= first && !isFullDay(tracker, missed) && (missed === day || tracker.days[missed]?.verdict !== "reset"); missed = addDays(missed, -1)) run.push(missed);
  return run;
};

/** Days that neither add to a streak nor break it: those that were given back, and those once spent waiting for a decision. */
const passedDays = (tracker: Tracker, today: string, among: readonly Decision[] = DECISIONS) => {
  const passed = new Set<string>();
  for (const [day, { verdict, decided_on }] of Object.entries(tracker.days)) {
    if (!verdict || !among.includes(verdict)) continue;
    if (verdict === "restored" || verdict === "cleared") missedRun(tracker, day).forEach((missed) => passed.add(missed));
    // A new season opens every day that was closed.
    const last = [lastDayOfSeason(tracker.seasons, day) ?? today, addDays(decided_on ?? day, -1), addDays(today, -1)].sort()[0];
    for (let held = addDays(day, 1); held <= last; held = addDays(held, 1)) passed.add(held);
  }
  return passed;
};

/** Days that are no longer shown as missed. */
export const clearedDays = (tracker: Tracker, today: string) => passedDays(tracker, today, ["cleared"]);

/** Nothing before this day counts towards a streak. */
const streakFloor = (tracker: Tracker, today: string) =>
  [seasonOn(tracker.seasons, today)?.start_day ?? "", tracker.streak_resets?.at(-1) ?? "", STREAKS_FROM].sort()[2];

const countBack = (tracker: Tracker, today: string, every: Every, isDone: (day: string) => boolean) => {
  const passed = every === "day" ? passedDays(tracker, today) : null;
  const start = streakFloor(tracker, today);
  // A week or month counts when any of its days do.
  const counts = (day: string) => periodEnd(every, day) >= start;
  const before = (day: string) => addDays(periodStart(every, day), -1);
  let day = isDone(today) ? today : before(today);
  let count = 0;
  while (counts(day) && (isDone(day) || passed?.has(day))) {
    if (isDone(day)) count += 1;
    day = before(day);
  }
  return count;
};

/** Days, weeks or months in a row, ending now, or one before if this one is not finished yet. */
export const habitStreak = (tracker: Tracker, habit: Habit, today: string) =>
  countBack(tracker, today, habit.every, (day) => isHabitDone(tracker, habit, day));

/** Days in a row with every daily habit finished. One missed day takes it back to nothing, unless the super admin restores it. */
export const fullDays = (tracker: Tracker, today: string) => countBack(tracker, today, "day", (day) => isFullDay(tracker, day));

/** What the streak would be with this missed day restored. For a season that is over, what it would have been at its end. */
export const restoredDays = (tracker: Tracker, day: string, today: string) =>
  fullDays(
    { ...tracker, days: { ...tracker.days, [day]: { ...tracker.days[day], verdict: "restored" } } },
    [lastDayOfSeason(tracker.seasons, day) ?? today, today].sort()[0],
  );

/** The missed days that keep a streak from going further back: the latest ones in a row whose reason took it to zero. */
const daysThatReset = (tracker: Tracker, today: string) => {
  const first = streakFloor(tracker, today);
  const passed = passedDays(tracker, today);
  let day = addDays(today, -1);
  while (day >= first && (isFullDay(tracker, day) || passed.has(day))) day = addDays(day, -1);
  const found: string[] = [];
  for (; day >= first && !isFullDay(tracker, day); day = addDays(day, -1)) if (tracker.days[day]?.verdict === "reset") found.push(day);
  return found;
};

export interface StreakBefore {
  /** The streak they get back, with any full days since. */
  streak: number;
  /** The missed days to restore, latest first. */
  days: string[];
  resets: string[];
}

/** How to undo the last reset, whether a missed day or a leader did it. Null when no streak would come back. */
export const streakBefore = (tracker: Tracker, today: string): StreakBefore | null => {
  const resets = tracker.streak_resets ?? [];
  const now = fullDays(tracker, today);
  const attempt = (left: string[], withDays: boolean): StreakBefore => {
    const undone = { ...tracker, streak_resets: left };
    const days = withDays ? daysThatReset(undone, today) : [];
    const restored = Object.fromEntries(days.map((day) => [day, { ...tracker.days[day], verdict: "restored" as const }]));
    return { streak: fullDays({ ...undone, days: { ...tracker.days, ...restored } }, today), days, resets: left };
  };
  const earlier = resets.slice(0, -1);
  return [attempt(resets, true), attempt(earlier, false), attempt(earlier, true)].find(({ streak }) => streak > now) ?? null;
};

/** The day a streak counts from when a leader resets it today. A day that is already full does not count again. */
export const resetFrom = (tracker: Tracker, today: string) => (isFullDay(tracker, today) ? addDays(today, 1) : today);

export interface SeasonResult {
  id: string;
  name: string;
  from: string;
  to: string;
  /** Every day with all daily habits finished, in a row or not. */
  full: number;
  /** The longest streak. */
  best: number;
}

/** What a member did in the seasons that are over, latest first. What came before the first season counts as one too. */
export const pastSeasons = (tracker: Tracker, today: string): SeasonResult[] => {
  const started = tracker.seasons.filter((season) => season.start_day <= today);
  if (started.length === 0) return [];
  const used = Object.keys(tracker.days).filter((day) => [tracker.days[day].counts, tracker.days[day].plans].some((record) => Object.keys(record).length > 0)).sort();
  const passed = passedDays(tracker, today);
  const spans = [{ id: "before", name: `Before ${started[0].name}`, start_day: used[0] ?? today }, ...started];
  return spans.slice(0, -1).flatMap(({ id, name, start_day: from }, index) => {
    const to = addDays(spans[index + 1].start_day, -1);
    if (!used.some((day) => day >= from && day <= to)) return [];
    let [full, streak, best] = [0, 0, 0];
    for (let day = from; day <= to; day = addDays(day, 1)) {
      if (isFullDay(tracker, day)) {
        full += 1;
        streak += 1;
        best = Math.max(best, streak);
      } else if (!passed.has(day)) streak = 0;
    }
    return [{ id, name, from, to, full, best }];
  }).reverse();
};

/** The season that began since this member signed, until they launch into it. */
export const seasonToLaunch = (tracker: Tracker, today: string) => {
  const season = seasonOn(tracker.seasons, today);
  return season && tracker.commitment && tracker.commitment.signed_day < season.start_day && tracker.launched !== season.id ? season : null;
};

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

/** Yesterday, when it was missed and the member has not yet written why. Today stays closed until they do. */
export const dayToAnswerFor = (tracker: Tracker, today: string) => {
  const yesterday = addDays(today, -1);
  if (yesterday < (seasonOn(tracker.seasons, today)?.start_day ?? "")) return null;
  if (passedDays(tracker, today).has(yesterday)) return null;
  const isOwed = tracker.commitment && yesterday >= tracker.commitment.signed_day && !isFullDay(tracker, yesterday) && !tracker.days[yesterday]?.review;
  return isOwed ? yesterday : null;
};

export const isCommitted = (tracker: Tracker, today: string) =>
  tracker.commitment !== null && addDays(tracker.commitment.signed_day, COMMITMENT_DAYS) > today;

export const describeCount = (count: number, unit: HabitUnit) => `${count} ${count === 1 ? HABIT_UNITS[unit].one : HABIT_UNITS[unit].many}`;
