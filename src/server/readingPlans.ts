import "server-only";
import { listChallenges, utcToday } from "@/server/challenges";
import { col, newId, now, toPublic, type Doc } from "@/server/db";
import { HttpError } from "@/server/http";
import { setPlanCount } from "@/server/tracker";
import { roundOn } from "@/lib/challenges";
import { addDays, daysBetween } from "@/lib/dates";
import { PLAN_HABITS } from "@/lib/habits";
import {
  BIBLE_SCOPES, finishesToday, hasOwnPlan, isActive, LEAST_A_DAY, LEAST_WORDS, longestPlan, MISTAKE_HOURS, planChapters, planDays, startOfDay,
  type BibleScope, type PlanKind, type ReadingNote, type ReadingPlan,
} from "@/lib/readingPlans";

type PlanDoc = Omit<ReadingPlan, "id"> & Doc & { user_id: string; round?: number };

const MAX_PLANS = 300;

const plans = () => col<PlanDoc>("reading_plans");
const toPlan = (doc: PlanDoc) =>
  ({ read_at: null, extended: false, stopped_at: null, stop_reason: null, challenge_id: null, ...toPublic(doc, ["user_id", "round"]) }) as ReadingPlan;

/** Someone let in later than this into a month of a monthly challenge starts with the next one. */
const LATE_DAYS = 7;

/** Gives someone in the Corner the plans of the challenges that are set and that they don't have yet. */
const joinChallenges = async (userId: string, mine: PlanDoc[]) => {
  const collection = await plans();
  const today = utcToday();
  let changed = false;
  for (const challenge of await listChallenges()) {
    const own = mine.filter((plan) => plan.challenge_id === challenge.id);
    const part = roundOn(challenge, today);
    if (!part || own.some((plan) => plan.round === part.round)) continue;
    // The day someone is on can be a day behind.
    const late = own.length === 0 && today > addDays(part.start_day, 1);
    if (late && challenge.monthly && daysBetween(part.start_day, today) > LATE_DAYS) continue;
    // Someone new gets as many days for it as the others had.
    const start = late && !challenge.monthly ? today : part.start_day;
    const end = late && !challenge.monthly ? addDays(today, daysBetween(part.start_day, part.end_day)) : part.end_day;
    for (const { _id } of own.filter((plan) => isActive(toPlan(plan)))) {
      await collection.updateOne({ _id }, { $set: { stopped_at: now(), stop_reason: "The next month of the challenge began." } });
    }
    const doc: PlanDoc = {
      // Two pages opened at once must not add it twice.
      _id: `${challenge.id}-${part.round}-${userId}`,
      user_id: userId,
      kind: "bible",
      title: challenge.monthly && challenge.months > 1 ? `${challenge.title}, month ${part.round + 1} of ${challenge.months}` : challenge.title,
      author: null,
      scope: challenge.scope,
      books: [],
      total: planChapters(challenge.scope).length,
      position: 0,
      start_day: start,
      end_day: end,
      anchor: { day: start, position: 0 },
      day_start: null,
      finished_at: null,
      read_at: null,
      extended: false,
      stopped_at: null,
      stop_reason: null,
      challenge_id: challenge.id,
      round: part.round,
      created_at: now(),
    };
    await collection.updateOne({ _id: doc._id }, { $setOnInsert: doc }, { upsert: true }).catch((error) => {
      if (error?.code !== 11000) throw error;
    });
    changed = true;
  }
  return changed;
};

/** The plans of someone in Billionaire's Corner, with those of the challenges. */
export const listPlans = async (userId: string): Promise<ReadingPlan[]> => {
  const find = async () => (await plans()).find({ user_id: userId }).sort({ created_at: 1 }).toArray();
  const mine = await find();
  return ((await joinChallenges(userId, mine)) ? await find() : mine).map(toPlan);
};

/** Ends a challenge for everyone. What was read stays in their records. */
export const endChallengePlans = async (challengeId: string) => {
  const collection = await plans();
  await collection.deleteMany({ challenge_id: challengeId, position: 0, stopped_at: null });
  await collection.updateMany({ challenge_id: challengeId, finished_at: null, stopped_at: null }, { $set: { stopped_at: now(), stop_reason: "Your leaders ended this challenge." } });
};

const checkLength = (kind: PlanKind, left: number, start: string, end: string) => {
  const days = daysBetween(start, end) + 1;
  if (days < 1) throw new HttpError(400, "The finish date is before the start.");
  const longest = longestPlan(kind, left);
  if (days > longest) {
    const pace = `${LEAST_A_DAY[kind]} ${kind === "bible" ? "chapters" : "pages"}`;
    throw new HttpError(400, `Read at least ${pace} a day. This can take ${longest} ${longest === 1 ? "day" : "days"} at most.`);
  }
};

export type NewPlan =
  | { kind: "bible"; scope: BibleScope; books: string[]; read_at: string; start_day: string; end_day: string }
  | { kind: "book"; title: string; author: string | null; total: number; read_at: string; start_day: string; end_day: string };

export const addPlan = async (userId: string, input: NewPlan) => {
  const collection = await plans();
  if (hasOwnPlan((await collection.find({ user_id: userId, kind: input.kind }).toArray()).map(toPlan), input.kind)) {
    throw new HttpError(400, `Finish your ${input.kind === "bible" ? "Bible" : "book"} plan first. You follow one at a time.`);
  }
  if ((await collection.countDocuments({ user_id: userId })) >= MAX_PLANS) {
    throw new HttpError(400, "You have reached the most plans one billionaire can have.");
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

  checkLength(input.kind, details.total, input.start_day, input.end_day);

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
    read_at: input.read_at,
    extended: false,
    stopped_at: null,
    stop_reason: null,
    challenge_id: null,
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

/** An active plan, or an error that says why it can't change. */
const findActive = async (userId: string, id: string) => {
  const plan = toPlan(await findPlan(userId, id));
  if (!isActive(plan)) throw new HttpError(400, "This plan has ended.");
  return plan;
};

/** The same, for what a member may not do with a plan their leaders gave to everyone. */
const findOwnActive = async (userId: string, id: string) => {
  const plan = await findActive(userId, id);
  if (plan.challenge_id) throw new HttpError(403, "Your leaders set this challenge for everyone, so only they can change it.");
  return plan;
};

/** A plan can always finish sooner. It can finish later once, with a reason. */
export const changeLength = async (userId: string, id: string, today: string, endDay: string, reason: string) => {
  const plan = await findOwnActive(userId, id);
  const from = plan.start_day > today ? plan.start_day : today;
  const position = startOfDay(plan, today);
  checkLength(plan.kind, plan.total - position, from, endDay);
  const later = endDay > plan.end_day;
  if (later && plan.extended) throw new HttpError(400, "You already gave this plan more time once. You can only finish it sooner.");
  if (later && reason.length < LEAST_WORDS.reason) throw new HttpError(400, "Please write why this plan needs more time.");
  return change(userId, id, {
    end_day: endDay,
    anchor: { day: from, position },
    ...(later ? { extended: true, extend_reason: reason } : {}),
  });
};

/** The plan stays in the member's record as one they did not finish. */
export const stopPlan = async (userId: string, id: string, reason: string) => {
  await findOwnActive(userId, id);
  return change(userId, id, { stopped_at: now(), stop_reason: reason });
};

/** Saves how far the member has read, and counts today's part in the habit tracker. */
export const saveProgress = async (userId: string, id: string, day: string, position: number, note: string) => {
  const plan = await findActive(userId, id);
  if (position > plan.total) throw new HttpError(400, `This plan ends at ${plan.total}.`);
  if (plan.anchor.day > day) throw new HttpError(400, "This plan has not started yet.");
  if (finishesToday(plan, day, position)) {
    if (note.length < LEAST_WORDS.note) throw new HttpError(400, "Please write what you learned and what you will do about it.");
    await (await notes()).insertOne({ _id: newId(), user_id: userId, plan_id: id, day, text: note, created_at: now() });
  }
  const start = startOfDay(plan, day);
  const today = planDays(plan, day)[0];
  const saved = await change(userId, id, {
    position,
    day_start: { day, position: start },
    finished_at: position === plan.total ? now() : null,
  });
  await setPlanCount(userId, day, id, {
    habit: PLAN_HABITS[plan.kind].key,
    count: Math.max(0, position - start),
    // A finished day of a plan is enough for the habit. A slow challenge, such as a chapter a day, only adds to it.
    done: today.to > today.from && position >= today.to && (!plan.challenge_id || daysBetween(plan.start_day, plan.end_day) < longestPlan(plan.kind, plan.total)),
  });
  return saved;
};

type NoteDoc = Doc & { user_id: string; plan_id: string; day: string; text: string; created_at: string };
const notes = () => col<NoteDoc>("reading_notes");

export const listNotes = async (userId: string, planId: string): Promise<ReadingNote[]> => {
  const docs = await (await notes()).find({ user_id: userId, plan_id: planId }).sort({ created_at: -1 }).limit(1000).toArray();
  return docs.map(({ _id, day, text }) => ({ id: _id, day, text }));
};

/** Only for a plan made by mistake. */
export const removePlan = async (userId: string, id: string) => {
  const plan = await findPlan(userId, id);
  if (plan.challenge_id) throw new HttpError(403, "Your leaders set this challenge for everyone, so only they can change it.");
  if (Date.now() - Date.parse(plan.created_at) > MISTAKE_HOURS * 3_600_000) {
    throw new HttpError(400, "Only a plan made in the last 24 hours can be deleted. You can finish it or stop it.");
  }
  await (await plans()).deleteOne({ _id: id });
};

export type PlanCorrection = { title: string; total: number; position: number; end_day: string; read_at: string | null; stopped: boolean };

/** What the super admin and the Corner's admins do: any change to a plan, without the member's own limits. */
export const correctPlan = async (userId: string, id: string, today: string, input: PlanCorrection) => {
  const plan = toPlan(await findPlan(userId, id));
  // The Bible has as many chapters as it has.
  const total = plan.kind === "bible" ? plan.total : input.total;
  if (input.position > total) throw new HttpError(400, `This plan ends at ${total}.`);
  const from = plan.start_day > today ? plan.start_day : today;
  const goesOn = !input.stopped && input.position < total;
  if (goesOn && !isActive(plan) && !plan.challenge_id && hasOwnPlan(await listPlans(userId), plan.kind)) {
    throw new HttpError(400, `This billionaire already follows another ${plan.kind === "bible" ? "Bible" : "book"} plan. Stop or finish that one first.`);
  }
  const moved = input.position !== plan.position || total !== plan.total;
  if (goesOn && input.end_day !== plan.end_day && input.end_day < from) throw new HttpError(400, "Please choose a finish date that has not passed.");
  return change(userId, id, {
    title: input.title,
    total,
    position: input.position,
    end_day: input.end_day,
    read_at: input.read_at,
    ...(moved ? { anchor: { day: from, position: input.position }, day_start: null } : {}),
    ...(!moved && input.end_day !== plan.end_day ? { anchor: { day: from, position: startOfDay(plan, today) } } : {}),
    finished_at: input.position === total ? plan.finished_at ?? now() : null,
    stopped_at: input.stopped ? plan.stopped_at ?? now() : null,
    stop_reason: input.stopped ? plan.stop_reason ?? "Stopped by an admin." : null,
  });
};

/** Deletes a plan of any age, with the notes written in it. */
export const deletePlan = async (userId: string, id: string) => {
  // It would come back the next time their plans are opened.
  if ((await findPlan(userId, id)).challenge_id) throw new HttpError(400, "This is a challenge for everyone. Stop it for this billionaire instead.");
  await (await notes()).deleteMany({ user_id: userId, plan_id: id });
  await (await plans()).deleteOne({ _id: id, user_id: userId });
};
