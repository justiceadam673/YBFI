import { differenceInCalendarDays, format, subDays } from "date-fns";
import { devotionals, type Devotional } from "@/data/devotionals";

export const DAILY_STEPS = ["read", "confess", "pray"] as const;

/** Every confession is said aloud this many times, in the Daily Walk and in Billionaire's Corner (Inventor, 2026-12-29). */
export const CONFESS_TIMES = 3;
export type DailyStep = (typeof DAILY_STEPS)[number];

/** Finished steps for each local calendar day, keyed by yyyy-MM-dd. */
export type DailyProgress = Record<string, DailyStep[]>;

export const dayKey = (date: Date) => format(date, "yyyy-MM-dd");

export const getDevotional = (date: Date): Devotional => {
  const day = differenceInCalendarDays(date, new Date(2026, 0, 1));
  const count = devotionals.length;
  return devotionals[((day % count) + count) % count];
};

export const isDayComplete = (progress: DailyProgress, date: Date) => {
  const done = progress[dayKey(date)] ?? [];
  return DAILY_STEPS.every((step) => done.includes(step));
};

/** Days in a row, ending today, or yesterday if today is not finished yet. */
export const getStreak = (progress: DailyProgress, today: Date) => {
  let day = isDayComplete(progress, today) ? today : subDays(today, 1);
  let streak = 0;
  while (isDayComplete(progress, day)) {
    streak += 1;
    day = subDays(day, 1);
  }
  return streak;
};
