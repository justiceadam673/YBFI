import "server-only";
import { col, newId, type Doc } from "@/server/db";
import { HttpError } from "@/server/http";
import { getDailyProgress } from "@/server/community";
import { DEFAULT_HABITS, type Habit, type Tracker, type TrackerDay } from "@/lib/habits";

type TrackerDoc = Doc & { habits: Habit[] };
type TrackerDayDoc = Doc & { user_id: string; day: string } & Partial<Omit<TrackerDay, "walk">>;

/** Enough for a streak of more than a year. */
const DAYS_KEPT_IN_VIEW = 400;

export const getHabits = async (userId: string): Promise<Habit[]> =>
  (await (await col<TrackerDoc>("trackers")).findOne({ _id: userId }))?.habits ?? DEFAULT_HABITS;

export const getTracker = async (userId: string): Promise<Tracker> => {
  const [habits, docs, walks] = await Promise.all([
    getHabits(userId),
    col<TrackerDayDoc>("tracker_days").then((days) => days.find({ user_id: userId }).sort({ day: -1 }).limit(DAYS_KEPT_IN_VIEW).toArray()),
    getDailyProgress(userId),
  ]);
  const days: Tracker["days"] = {};
  for (const { day, counts, plans, goals } of docs) {
    days[day] = { counts: counts ?? {}, plans: plans ?? {}, goals: goals ?? {}, walk: [] };
  }
  for (const [day, walk] of Object.entries(walks)) {
    days[day] = { ...(days[day] ?? { counts: {}, plans: {}, goals: {} }), walk };
  }
  return { habits, days };
};

const goalsOf = (habits: Habit[]) => Object.fromEntries(habits.map(({ key, unit, goal }) => [key, { unit, goal }]));

const setOnDay = async (userId: string, day: string, set: Record<string, unknown>) => {
  const days = await col<TrackerDayDoc>("tracker_days");
  await days.updateOne({ user_id: userId, day }, { $set: set, $setOnInsert: { _id: newId() } }, { upsert: true });
};

/** Sets what the member entered for one habit on one day. */
export const setCount = async (userId: string, day: string, key: string, count: number) => {
  const habits = await getHabits(userId);
  if (!habits.some((habit) => habit.key === key)) throw new HttpError(404, "This habit is no longer in your tracker.");
  await setOnDay(userId, day, { [`counts.${key}`]: count, goals: goalsOf(habits) });
};

/** Sets what one reading plan added on one day. Sending the same position twice changes nothing. */
export const setPlanCount = async (userId: string, day: string, planId: string, habit: string, count: number) => {
  await setOnDay(userId, day, { [`plans.${planId}`]: { habit, count }, goals: goalsOf(await getHabits(userId)) });
};

/** Changes the habits and goals from this day on. Earlier days keep the goals they had. */
export const saveHabits = async (userId: string, day: string, habits: Habit[]) => {
  await (await col<TrackerDoc>("trackers")).updateOne({ _id: userId }, { $set: { habits } }, { upsert: true });
  await (await col<TrackerDayDoc>("tracker_days")).updateOne({ user_id: userId, day }, { $set: { goals: goalsOf(habits) } });
};
