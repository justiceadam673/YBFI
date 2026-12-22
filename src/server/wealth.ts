import "server-only";
import { col, newId, now, toPublic, type Doc } from "@/server/db";
import { HttpError } from "@/server/http";
import { MONEY_HABITS, type Currency, type MoneyEntry, type Wealth } from "@/lib/wealth";

type MoneyDoc = Omit<MoneyEntry, "id"> & Doc & { user_id: string };

const MAX_ENTRIES = 5000;

const entries = () => col<MoneyDoc>("money_entries");

export const getWealth = async (userId: string): Promise<Wealth> => {
  const [docs, tracker] = await Promise.all([
    entries().then((money) => money.find({ user_id: userId }).sort({ day: -1, created_at: -1 }).limit(MAX_ENTRIES).toArray()),
    col("trackers").then((trackers) => trackers.findOne({ _id: userId })),
  ]);
  return { entries: docs.map((doc) => toPublic(doc, ["user_id"]) as MoneyEntry), rate: tracker?.naira_rate ?? null };
};

export type NewEntry = { kind: MoneyEntry["kind"]; day: string; amount: number; currency: Currency; rate: number | null; note: string | null };

export const addEntry = async (userId: string, { rate, ...entry }: NewEntry) => {
  if (entry.currency === "NGN" && !rate) throw new HttpError(400, "Please enter how many naira make one dollar.");
  const money = await entries();
  if ((await money.countDocuments({ user_id: userId })) >= MAX_ENTRIES) throw new HttpError(400, "Your money record is full.");
  const usd = Math.round((entry.currency === "NGN" ? entry.amount / rate! : entry.amount) * 100) / 100;
  await money.insertOne({ _id: newId(), user_id: userId, ...entry, usd, created_at: now() });
  if (rate) await (await col("trackers")).updateOne({ _id: userId }, { $set: { naira_rate: rate } }, { upsert: true });
};

export const removeEntry = async (userId: string, id: string) => {
  await (await entries()).deleteOne({ _id: id, user_id: userId });
};

/** Gifts and savings of each day, which count in the habit tracker. */
export const moneyHabits = async (userId: string, from: string) => {
  const docs = await (await entries())
    .find({ user_id: userId, day: { $gte: from }, kind: { $in: Object.keys(MONEY_HABITS) as MoneyEntry["kind"][] } })
    .project<Pick<MoneyDoc, "day" | "kind">>({ day: 1, kind: 1 })
    .toArray();
  const days: Record<string, Record<string, number>> = {};
  for (const { day, kind } of docs) {
    const habit = MONEY_HABITS[kind]!;
    days[day] ??= {};
    days[day][habit] = (days[day][habit] ?? 0) + 1;
  }
  return days;
};
