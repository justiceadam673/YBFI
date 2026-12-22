import "server-only";
import { col, newId, now } from "@/server/db";
import { DAILY_STEPS, type DailyProgress, type DailyStep } from "@/lib/dailyWalk";
import type { Encouragement, PrayerRequest, Testimony } from "@/lib/community";
import type { CurrentUser } from "@/server/auth";

export interface PrayerDoc {
  _id: string;
  user_id: string | null;
  name: string;
  prayer: string;
  is_anonymous: boolean;
  legacy_prayer_count?: number;
  prayed_by?: string[];
  status?: "open" | "answered";
  answer_note?: string | null;
  answered_at?: string | null;
  created_at: string;
}

interface EncouragementDoc {
  _id: string;
  prayer_id: string;
  user_id: string;
  name: string;
  text: string;
  created_at: string;
}

interface TestimonyDoc {
  _id: string;
  user_id: string | null;
  name: string;
  testimony: string;
  approved: boolean;
  amen_by?: string[];
  created_at: string;
}

interface DailyWalkDoc {
  _id: string;
  user_id: string;
  day: string;
  steps: DailyStep[];
}

type Member = { id: string; name: string };
/** Who is reading. Admins may remove what anyone wrote, and members what they wrote themselves. */
type Reader = Pick<CurrentUser, "id" | "role">;

const mayRemove = (doc: { user_id: string | null }, reader: Reader | null) =>
  reader !== null && (reader.role === "admin" || doc.user_id === reader.id);

const toPrayer = (doc: PrayerDoc, reader: Reader, encouragements: Encouragement[]): PrayerRequest => {
  const prayedBy = doc.prayed_by ?? [];
  return {
    id: doc._id,
    name: doc.is_anonymous ? null : doc.name,
    prayer: doc.prayer,
    prayer_count: (doc.legacy_prayer_count ?? 0) + prayedBy.length,
    prayed_by_me: prayedBy.includes(reader.id),
    is_mine: doc.user_id === reader.id,
    can_remove: mayRemove(doc, reader),
    status: doc.status ?? "open",
    answer_note: doc.answer_note ?? null,
    answered_at: doc.answered_at ?? null,
    created_at: doc.created_at,
    encouragements,
  };
};

export const listPrayers = async (reader: Reader): Promise<PrayerRequest[]> => {
  const prayers = await col<PrayerDoc>("prayer_requests");
  const docs = await prayers.find({}).sort({ created_at: -1 }).limit(200).toArray();
  const notes = await col<EncouragementDoc>("prayer_encouragements");
  const noteDocs = await notes
    .find({ prayer_id: { $in: docs.map((doc) => doc._id) } })
    .sort({ created_at: 1 })
    .toArray();

  const byPrayer = new Map<string, Encouragement[]>();
  for (const note of noteDocs) {
    const list = byPrayer.get(note.prayer_id) ?? [];
    list.push({ id: note._id, name: note.name, text: note.text, created_at: note.created_at, can_remove: mayRemove(note, reader) });
    byPrayer.set(note.prayer_id, list);
  }
  return docs.map((doc) => toPrayer(doc, reader, byPrayer.get(doc._id) ?? []));
};

export const addPrayer = async (member: Member & Reader, prayer: string, isAnonymous: boolean) => {
  const prayers = await col<PrayerDoc>("prayer_requests");
  const doc: PrayerDoc = {
    _id: newId(),
    user_id: member.id,
    name: isAnonymous ? "Anonymous" : member.name,
    prayer,
    is_anonymous: isAnonymous,
    legacy_prayer_count: 0,
    prayed_by: [],
    status: "open",
    answer_note: null,
    answered_at: null,
    created_at: now(),
  };
  await prayers.insertOne(doc);
  return toPrayer(doc, member, []);
};

/** Counts each member once, however often they tap. Returns false if there is no such request. */
export const prayFor = async (id: string, userId: string) => {
  const prayers = await col<PrayerDoc>("prayer_requests");
  const result = await prayers.updateOne({ _id: id }, { $addToSet: { prayed_by: userId } });
  return result.matchedCount > 0;
};

export const addEncouragement = async (id: string, member: Member, text: string) => {
  const prayers = await col<PrayerDoc>("prayer_requests");
  if (!(await prayers.findOne({ _id: id }))) return false;
  const notes = await col<EncouragementDoc>("prayer_encouragements");
  await notes.insertOne({
    _id: newId(),
    prayer_id: id,
    user_id: member.id,
    name: member.name,
    text,
    created_at: now(),
  });
  return true;
};

/** Only the member who asked can mark a request as answered. */
export const markAnswered = async (id: string, userId: string, note: string) => {
  const prayers = await col<PrayerDoc>("prayer_requests");
  const result = await prayers.updateOne(
    { _id: id, user_id: userId },
    { $set: { status: "answered", answer_note: note || null, answered_at: now() } }
  );
  return result.matchedCount > 0;
};

export const listTestimonies = async (reader: Reader | null, limit = 100): Promise<Testimony[]> => {
  const testimonies = await col<TestimonyDoc>("testimonies");
  const docs = await testimonies.find({ approved: true }).sort({ created_at: -1 }).limit(limit).toArray();
  return docs.map((doc) => ({
    id: doc._id,
    name: doc.name,
    testimony: doc.testimony,
    amen_count: doc.amen_by?.length ?? 0,
    amen_by_me: reader !== null && (doc.amen_by ?? []).includes(reader.id),
    can_remove: mayRemove(doc, reader),
    created_at: doc.created_at,
  }));
};

export const addTestimony = async (member: Member, testimony: string) => {
  const testimonies = await col<TestimonyDoc>("testimonies");
  await testimonies.insertOne({
    _id: newId(),
    user_id: member.id,
    name: member.name,
    testimony,
    // Testimonies have always been shown at once, without a review step.
    approved: true,
    amen_by: [],
    created_at: now(),
  });
};

export const setAmen = async (id: string, userId: string, amen: boolean) => {
  const testimonies = await col<TestimonyDoc>("testimonies");
  const result = await testimonies.updateOne(
    { _id: id, approved: true },
    amen ? { $addToSet: { amen_by: userId } } : { $pull: { amen_by: userId } }
  );
  return result.matchedCount > 0;
};

/** Says whether it was removed, was already gone, or is not theirs to remove. */
type Removal = "removed" | "missing" | "refused";

export const removeTestimony = async (id: string, reader: Reader): Promise<Removal> => {
  const testimonies = await col<TestimonyDoc>("testimonies");
  const doc = await testimonies.findOne({ _id: id });
  if (!doc) return "missing";
  if (!mayRemove(doc, reader)) return "refused";
  await testimonies.deleteOne({ _id: id });
  return "removed";
};

/** Removes a prayer request together with its encouragements. */
export const removePrayer = async (id: string, reader: Reader): Promise<Removal> => {
  const prayers = await col<PrayerDoc>("prayer_requests");
  const doc = await prayers.findOne({ _id: id });
  if (!doc) return "missing";
  if (!mayRemove(doc, reader)) return "refused";
  await prayers.deleteOne({ _id: id });
  await (await col<EncouragementDoc>("prayer_encouragements")).deleteMany({ prayer_id: id });
  return "removed";
};

export const removeEncouragement = async (prayerId: string, id: string, reader: Reader): Promise<Removal> => {
  const notes = await col<EncouragementDoc>("prayer_encouragements");
  const doc = await notes.findOne({ _id: id, prayer_id: prayerId });
  if (!doc) return "missing";
  if (!mayRemove(doc, reader)) return "refused";
  await notes.deleteOne({ _id: id });
  return "removed";
};

export const getDailyProgress = async (userId: string): Promise<DailyProgress> => {
  const walks = await col<DailyWalkDoc>("daily_walk");
  const docs = await walks.find({ user_id: userId }).sort({ day: -1 }).limit(400).toArray();
  return Object.fromEntries(docs.map((doc) => [doc.day, doc.steps]));
};

export const addDailyStep = async (userId: string, day: string, step: DailyStep) => {
  const walks = await col<DailyWalkDoc>("daily_walk");
  await walks.updateOne(
    { user_id: userId, day },
    { $addToSet: { steps: step }, $setOnInsert: { _id: newId() } },
    { upsert: true }
  );
};

/** The member's own calendar day, which can be a day either side of the server's. */
export const isCurrentDay = (value: string) => {
  const time = Date.parse(`${value}T12:00:00Z`);
  return !Number.isNaN(time) && Math.abs(time - Date.now()) < 38 * 60 * 60 * 1000;
};
