import "server-only";
import { col, newId, now, toPublic, type Doc } from "@/server/db";
import { HttpError } from "@/server/http";
import { setPlanCount } from "@/server/tracker";
import { addDays, daysBetween } from "@/lib/dates";
import { PLAN_HABITS } from "@/lib/habits";
import { BIBLE_SCOPES, MAX_PLAN_DAYS, planChapters, startOfDay, type BibleScope, type ReadingPlan } from "@/lib/readingPlans";

type PlanDoc = Omit<ReadingPlan, "id"> & Doc & { user_id: string };

const MAX_PLANS = 60;

const plans = () => col<PlanDoc>("reading_plans");
const toPlan = (doc: PlanDoc) => toPublic(doc, ["user_id"]) as ReadingPlan;

export const listPlans = async (userId: string): Promise<ReadingPlan[]> =>
  (await (await plans()).find({ user_id: userId }).sort({ created_at: 1 }).toArray()).map(toPlan);

const checkLength = (start: string, end: string) => {
  const days = daysBetween(start, end) + 1;
  if (days < 1) throw new HttpError(400, "The finish date is before the start.");
  if (days > MAX_PLAN_DAYS) throw new HttpError(400, "A plan can last three years at most.");
};

export type NewPlan =
  | { kind: "bible"; scope: BibleScope; books: string[]; start_day: string; end_day: string }
  | { kind: "book"; title: string; author: string | null; total: number; start_day: string; end_day: string };

export const addPlan = async (userId: string, input: NewPlan) => {
  checkLength(input.start_day, input.end_day);
  const collection = await plans();
  if ((await collection.countDocuments({ user_id: userId })) >= MAX_PLANS) {
    throw new HttpError(400, "You have many plans already. Please remove one you no longer need.");
  }

  let details: Pick<ReadingPlan, "title" | "author" | "scope" | "books" | "total">;
  if (input.kind === "bible") {
    const books = input.scope === "custom" ? input.books : [];
    const chapters = planChapters(input.scope, books);
    if (chapters.length === 0) throw new HttpError(400, "Please choose at least one book of the Bible.");
    const names = [...new Set(chapters.map((chapter) => chapter.book.name))];
    const title =
      input.scope !== "custom"
        ? BIBLE_SCOPES.find((scope) => scope.key === input.scope)!.name
        : names.length > 3
          ? `${names[0]}, ${names[1]} and ${names.length - 2} more`
          : new Intl.ListFormat("en-GB").format(names);
    details = { title, author: null, scope: input.scope, books, total: chapters.length };
  } else {
    details = { title: input.title, author: input.author, scope: null, books: [], total: input.total };
  }

  const doc: PlanDoc = {
    _id: newId(),
    user_id: userId,
    kind: input.kind,
    ...details,
    position: 0,
    start_day: input.start_day,
    end_day: input.end_day,
    anchor: { day: input.start_day, position: 0 },
    day_start: null,
    finished_at: null,
    created_at: now(),
  };
  await collection.insertOne(doc);
  return toPlan(doc);
};

const findPlan = async (userId: string, id: string) => {
  const plan = await (await plans()).findOne({ _id: id, user_id: userId });
  if (!plan) throw new HttpError(404, "This plan is no longer here.");
  return plan;
};

const change = async (userId: string, id: string, set: Partial<PlanDoc>) => {
  const doc = await (await plans()).findOneAndUpdate({ _id: id, user_id: userId }, { $set: set }, { returnDocument: "after" });
  if (!doc) throw new HttpError(404, "This plan is no longer here.");
  return toPlan(doc);
};

/** Gives the plan a new finish date and shares what is left over the days until then. */
export const changeLength = async (userId: string, id: string, today: string, endDay: string) => {
  const plan = await findPlan(userId, id);
  const from = plan.start_day > today ? plan.start_day : today;
  checkLength(from, endDay);
  return change(userId, id, { end_day: endDay, anchor: { day: from, position: startOfDay(toPlan(plan), today) } });
};

/** Starts the plan again from the first page, with the same number of days. */
export const restartPlan = async (userId: string, id: string, today: string) => {
  const plan = await findPlan(userId, id);
  return change(userId, id, {
    position: 0,
    day_start: null,
    finished_at: null,
    start_day: today,
    end_day: addDays(today, daysBetween(plan.start_day, plan.end_day)),
    anchor: { day: today, position: 0 },
  });
};

/** Saves how far the member has read, and counts today's part in Billionaire's Corner. */
export const saveProgress = async (userId: string, id: string, day: string, position: number) => {
  const plan = await findPlan(userId, id);
  if (position > plan.total) throw new HttpError(400, `This plan ends at ${plan.total}.`);
  const start = startOfDay(toPlan(plan), day);
  const saved = await change(userId, id, {
    position,
    day_start: { day, position: start },
    finished_at: position === plan.total ? (plan.finished_at ?? now()) : null,
  });
  await setPlanCount(userId, day, id, PLAN_HABITS[plan.kind].key, Math.max(0, position - start));
  return saved;
};

/** What was read stays in Billionaire's Corner. */
export const removePlan = async (userId: string, id: string) => {
  await (await plans()).deleteOne({ _id: id, user_id: userId });
};
