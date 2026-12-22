import "server-only";
import { col, newId, type Doc } from "@/server/db";
import { HttpError } from "@/server/http";
import { getDailyProgress } from "@/server/community";
import { moneyHabits } from "@/server/wealth";
import { addDays, formatDay } from "@/lib/dates";
import { EASIER_AFTER_DAYS, isCore, isEasier, withCore, type Commitment, type Habit, type LeastGoals, type Tracker, type TrackerDay } from "@/lib/habits";

type TrackerDoc = Doc & { habits?: Habit[]; commitment?: Commitment; least?: LeastGoals; easier_from?: string };
type TrackerDayDoc = Doc & { user_id: string; day: string } & Partial<Omit<TrackerDay, "walk" | "money">>;

/** Enough for a year of full days. */
const DAYS_IN_VIEW = 400;

const trackers = () => col<TrackerDoc>("trackers");
const trackerDays = () => col<TrackerDayDoc>("tracker_days");

const findTracker = async (userId: string) => {
  const doc = await (await trackers()).findOne({ _id: userId });
  const least = doc?.least ?? {};
  return { commitment: doc?.commitment ?? null, easier_from: doc?.easier_from ?? null, least, habits: withCore(doc?.habits ?? [], least) };
};

/** Everyone who has ever signed the commitment. */
export const cornerMemberIds = async () => (await (await trackers()).find({}, { projection: { _id: 1 } }).toArray()).map((doc) => doc._id);

export const isInCorner = async (userId: string) => (await (await trackers()).countDocuments({ _id: userId }, { limit: 1 })) > 0;

export const getTracker = async (userId: string): Promise<Tracker> => {
  const first = addDays(new Date().toISOString().slice(0, 10), -DAYS_IN_VIEW);
  const [tracker, docs, walks, money] = await Promise.all([
    findTracker(userId),
    trackerDays().then((days) => days.find({ user_id: userId, day: { $gte: first } }).toArray()),
    getDailyProgress(userId),
    moneyHabits(userId, first),
  ]);
  const days: Tracker["days"] = {};
  const on = (day: string) => (days[day] ??= { counts: {}, plans: {}, goals: {}, review: null, walk: [], money: {} });
  for (const { day, counts, plans, goals, review } of docs) Object.assign(on(day), { counts: counts ?? {}, plans: plans ?? {}, goals: goals ?? {}, review: review ?? null });
  for (const [day, walk] of Object.entries(walks)) on(day).walk = walk;
  for (const [day, habits] of Object.entries(money)) on(day).money = habits;
  return { ...tracker, days };
};

const goalsOf = (habits: Habit[]) => Object.fromEntries(habits.map(({ key, unit, goal }) => [key, { unit, goal }]));

const setOnDay = async (userId: string, day: string, set: Record<string, unknown>) => {
  await (await trackerDays()).updateOne({ user_id: userId, day }, { $set: set, $setOnInsert: { _id: newId() } }, { upsert: true });
};

/** Sets what the member entered for one habit on one day. */
export const setCount = async (userId: string, day: string, key: string, count: number) => {
  const { habits } = await findTracker(userId);
  if (!habits.some((habit) => habit.key === key)) throw new HttpError(404, "This habit is no longer in your tracker.");
  await setOnDay(userId, day, { [`counts.${key}`]: count, goals: goalsOf(habits) });
};

/** Sets what one reading plan added on one day. Sending the same position twice changes nothing. */
export const setPlanCount = async (userId: string, day: string, planId: string, plan: TrackerDay["plans"][string]) => {
  await setOnDay(userId, day, { [`plans.${planId}`]: plan, goals: goalsOf((await findTracker(userId)).habits) });
};

export const saveReview = (userId: string, day: string, review: string) => setOnDay(userId, day, { review });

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

/** Sets the counts and the reason of any day. */
export const correctDay = async (userId: string, day: string, counts: Record<string, number>, review?: string) => {
  const { habits } = await findTracker(userId);
  const known = Object.entries(counts).filter(([key]) => habits.some((habit) => habit.key === key));
  await setOnDay(userId, day, { ...Object.fromEntries(known.map(([key, count]) => [`counts.${key}`, count])), ...(review === undefined ? {} : { review: review || null }) });
};

/** Sets the habits from this day on. A core goal that changes becomes the least the member may choose. */
export const correctHabits = async (userId: string, day: string, wanted: Habit[]) => {
  const { habits: before, least: old } = await findTracker(userId);
  const changed = wanted.filter((habit) => isCore(habit.key) && before.find((item) => item.key === habit.key)?.goal !== habit.goal);
  const least = { ...old, ...Object.fromEntries(changed.map((habit) => [habit.key, habit.goal])) };
  const habits = withCore(wanted, least);
  await (await trackers()).updateOne({ _id: userId }, { $set: { habits, least } });
  await (await trackerDays()).updateOne({ user_id: userId, day }, { $set: { goals: goalsOf(habits) } });
};

export const correctCommitment = async (userId: string, { name, why, goal_usd }: Pick<Commitment, "name" | "goal_usd"> & { why?: string }) => {
  const result = await (await trackers()).updateOne(
    { _id: userId, commitment: { $exists: true } },
    { $set: { "commitment.name": name, "commitment.goal_usd": goal_usd, ...(why === undefined ? {} : { "commitment.why": why }) } },
  );
  if (!result.matchedCount) throw new HttpError(400, "This member has not signed yet.");
};

/** The member has to sign again before they can go on. Their records stay. */
export const clearCommitment = async (userId: string) => {
  await (await trackers()).updateOne({ _id: userId }, { $unset: { commitment: "" } });
};
