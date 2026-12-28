import "server-only";
import { col, newId, type Doc } from "@/server/db";
import { HttpError } from "@/server/http";
import { getDailyProgress } from "@/server/community";
import { listSeasons } from "@/server/seasons";
import { moneyHabits } from "@/server/wealth";
import type { StreakChange } from "@/lib/corner";
import { addDays, formatDay, nigeriaHour } from "@/lib/dates";
import { dayToAnswerFor, EASIER_AFTER_DAYS, fullDays, isCore, isEasier, resetFrom, streakBefore, withCore, type Commitment, type Decision, type Habit, type LeastGoals, type Tracker, type TrackerDay } from "@/lib/habits";

type TrackerDoc = Doc & { habits?: Habit[]; commitment?: Commitment; least?: LeastGoals; easier_from?: string; launched?: string; streak_resets?: string[] };
type TrackerDayDoc = Doc & { user_id: string; day: string } & Partial<Omit<TrackerDay, "walk" | "money">>;

/** Enough for a year of full days. */
const DAYS_IN_VIEW = 400;

const trackers = () => col<TrackerDoc>("trackers");
const trackerDays = () => col<TrackerDayDoc>("tracker_days");

const findTracker = async (userId: string) => {
  const doc = await (await trackers()).findOne({ _id: userId });
  const least = doc?.least ?? {};
  return { commitment: doc?.commitment ?? null, easier_from: doc?.easier_from ?? null, launched: doc?.launched ?? null, streak_resets: doc?.streak_resets ?? [], least, habits: withCore(doc?.habits ?? [], least) };
};

/** Whether someone recorded anything in the Corner, even if they are no longer in it. */
export const hasRecord = async (userId: string) => (await (await trackers()).countDocuments({ _id: userId }, { limit: 1 })) > 0;

export const getTracker = async (userId: string): Promise<Tracker> => {
  const first = addDays(new Date().toISOString().slice(0, 10), -DAYS_IN_VIEW);
  const [tracker, docs, walks, money, seasons] = await Promise.all([
    findTracker(userId),
    trackerDays().then((days) => days.find({ user_id: userId, day: { $gte: first } }).toArray()),
    getDailyProgress(userId),
    moneyHabits(userId, first),
    listSeasons(),
  ]);
  const days: Tracker["days"] = {};
  const on = (day: string) => (days[day] ??= { counts: {}, plans: {}, goals: {}, review: null, walk: [], money: {} });
  for (const { day, counts, plans, goals, hours, review, verdict, decided_on } of docs) Object.assign(on(day), { hours: hours ?? {}, verdict: verdict ?? null, decided_on: decided_on ?? null, counts: counts ?? {}, plans: plans ?? {}, goals: goals ?? {}, review: review ?? null });
  for (const [day, walk] of Object.entries(walks)) on(day).walk = walk;
  for (const [day, habits] of Object.entries(money)) on(day).money = habits;
  return { ...tracker, seasons, days };
};

const goalsOf = (habits: Habit[]) => Object.fromEntries(habits.map(({ key, unit, goal }) => [key, { unit, goal }]));

const setOnDay = async (userId: string, day: string, set: Record<string, unknown>) => {
  await (await trackerDays()).updateOne({ user_id: userId, day }, { $set: set, $setOnInsert: { _id: newId() } }, { upsert: true });
};

/** Refuses anything new on a day that is still closed because of a missed one. */
export const requireOpenDay = async (userId: string, day: string) => {
  const tracker = await getTracker(userId);
  if (dayToAnswerFor(tracker, day)) throw new HttpError(403, "Write why you missed yesterday first.");
};

/** Sets what the member entered for one habit on one day. */
export const setCount = async (userId: string, day: string, key: string, count: number) => {
  const { habits } = await findTracker(userId);
  if (!habits.some((habit) => habit.key === key)) throw new HttpError(404, "This habit is no longer in your tracker.");
  await setOnDay(userId, day, { [`counts.${key}`]: count, [`hours.${key}`]: nigeriaHour(), goals: goalsOf(habits) });
};

/** Sets what one reading plan added on one day. Sending the same position twice changes nothing. */
export const setPlanCount = async (userId: string, day: string, planId: string, plan: TrackerDay["plans"][string]) => {
  await setOnDay(userId, day, { [`plans.${planId}`]: plan, [`hours.${plan.habit}`]: nigeriaHour(), goals: goalsOf((await findTracker(userId)).habits) });
};

/** Saves why a day was missed, which opens the next one with the streak at zero. A reason that was sent can't be changed. */
export const saveReview = async (userId: string, day: string, review: string) => {
  const result = await (await trackerDays())
    .updateOne({ user_id: userId, day, review: null as never }, { $set: { review, verdict: "reset" }, $setOnInsert: { _id: newId() } }, { upsert: true })
    .catch((error) => {
      // The day is there already, with a reason.
      if (error?.code === 11000) return null;
      throw error;
    });
  if (!result) throw new HttpError(409, "You have already written why you missed this day.");
};

/** Takes the member into a season that has begun. */
export const launchSeason = async (userId: string, day: string, id: string) => {
  if (!(await listSeasons()).some((season) => season.id === id && season.start_day <= day)) throw new HttpError(404, "This season has not begun.");
  await (await trackers()).updateOne({ _id: userId }, { $set: { launched: id } }, { upsert: true });
};

/** Changes the habits from this day on. Raising is always allowed; making them easier has to wait. */
export const saveHabits = async (userId: string, day: string, wanted: Habit[]) => {
  const { habits: before, easier_from, least } = await findTracker(userId);
  const habits = withCore(wanted, least);
  const easier = isEasier(before, habits);
  if (easier && easier_from && day < easier_from) {
    throw new HttpError(400, `You can raise a goal or add a habit today. You can lower or remove one from ${formatDay(easier_from)}.`);
  }
  const set = easier ? { habits, easier_from: addDays(day, EASIER_AFTER_DAYS) } : { habits };
  await (await trackers()).updateOne({ _id: userId }, { $set: set }, { upsert: true });
  await (await trackerDays()).updateOne({ user_id: userId, day }, { $set: { goals: goalsOf(habits) } });
};

export const signCommitment = async (userId: string, commitment: Commitment) => {
  const easier_from = addDays(commitment.signed_day, EASIER_AFTER_DAYS);
  await (await trackers()).updateOne({ _id: userId }, { $set: { commitment, easier_from } }, { upsert: true });
};

/*
 * What the super admin and the Corner's admins do to a member's record. None of the member's own limits apply.
 */

/** Changes what a missed day does to the streak. */
export const decideDay = async (userId: string, day: string, verdict: Decision) => {
  const changed = await (await trackerDays()).updateOne({ user_id: userId, day, review: { $type: "string" } }, { $set: { verdict } });
  if (!changed.matchedCount) throw new HttpError(404, "There is no reason for this day.");
};

/** Takes a streak to zero, or undoes the last reset. Answers whether there was anything to change. */
export const changeStreak = async (userId: string, today: string, change: StreakChange) => {
  const tracker = await getTracker(userId);
  if (change === "reset") {
    if (fullDays(tracker, today) === 0) return false;
    await (await trackers()).updateOne({ _id: userId }, { $set: { streak_resets: [...(tracker.streak_resets ?? []), resetFrom(tracker, today)] } }, { upsert: true });
    return true;
  }
  const before = streakBefore(tracker, today);
  if (!before) return false;
  if (before.days.length > 0) await (await trackerDays()).updateMany({ user_id: userId, day: { $in: before.days } }, { $set: { verdict: "restored" } });
  await (await trackers()).updateOne({ _id: userId }, { $set: { streak_resets: before.resets } });
  return true;
};

/** Sets the counts and the reason of any day. Without a reason the member has to write one again. */
export const correctDay = async (userId: string, day: string, counts: Record<string, number>, review?: string) => {
  const { habits } = await findTracker(userId);
  const known = Object.entries(counts).filter(([key]) => habits.some((habit) => habit.key === key));
  await setOnDay(userId, day, { ...Object.fromEntries(known.map(([key, count]) => [`counts.${key}`, count])), ...(review === undefined ? {} : review ? { review } : { review: null, verdict: null }) });
};

/** Sets the habits from this day on. A core goal that changes becomes the least the member may choose. */
export const correctHabits = async (userId: string, day: string, wanted: Habit[]) => {
  const { habits: before, least: old } = await findTracker(userId);
  const changed = wanted.filter((habit) => isCore(habit.key) && before.find((item) => item.key === habit.key)?.goal !== habit.goal);
  const least = { ...old, ...Object.fromEntries(changed.map((habit) => [habit.key, habit.goal])) };
  const habits = withCore(wanted, least);
  await (await trackers()).updateOne({ _id: userId }, { $set: { habits, least } }, { upsert: true });
  await (await trackerDays()).updateOne({ user_id: userId, day }, { $set: { goals: goalsOf(habits) } });
};

export const correctCommitment = async (userId: string, { name, why, goal_usd }: Pick<Commitment, "name" | "goal_usd"> & { why?: string }) => {
  const result = await (await trackers()).updateOne(
    { _id: userId, commitment: { $exists: true } },
    { $set: { "commitment.name": name, "commitment.goal_usd": goal_usd, ...(why === undefined ? {} : { "commitment.why": why }) } },
  );
  if (!result.matchedCount) throw new HttpError(400, "This billionaire has not signed yet.");
};

/** The member has to sign again before they can go on. Their records stay. */
export const clearCommitment = async (userId: string) => {
  await (await trackers()).updateOne({ _id: userId }, { $unset: { commitment: "" } });
};
