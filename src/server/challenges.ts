import "server-only";
import { col, newId, now, toPublic, type Doc } from "@/server/db";
import { HttpError } from "@/server/http";
import { CHALLENGE_LIMITS, lastDay, type Challenge } from "@/lib/challenges";
import { BIBLE_SCOPES } from "@/lib/readingPlans";

type ChallengeDoc = Doc & Omit<Challenge, "id"> & { created_by: string; created_at: string; ended_at: string | null };

const challenges = () => col<ChallengeDoc>("corner_challenges");

export const utcToday = () => new Date().toISOString().slice(0, 10);

/** The challenges that are under way or still to come. */
export const listChallenges = async (): Promise<Challenge[]> => {
  const docs = await (await challenges()).find({ ended_at: null }).sort({ start_day: 1 }).toArray();
  return docs.filter((doc) => lastDay(doc) >= utcToday()).map((doc) => toPublic(doc, ["created_by", "created_at", "ended_at"]) as Challenge);
};

export const addChallenge = async (userId: string, input: Omit<Challenge, "id" | "title">) => {
  const running = await listChallenges();
  if (running.length >= CHALLENGE_LIMITS.running) throw new HttpError(400, `There can be ${CHALLENGE_LIMITS.running} challenges at a time. End one first.`);
  if (running.some((challenge) => challenge.scope === input.scope)) throw new HttpError(409, "A challenge with this reading is already set. End it first.");
  const title = BIBLE_SCOPES.find((scope) => scope.key === input.scope)!.name;
  await (await challenges()).insertOne({ _id: newId(), title, ...input, created_by: userId, created_at: now(), ended_at: null });
};

export const closeChallenge = async (id: string) => {
  const result = await (await challenges()).updateOne({ _id: id, ended_at: null }, { $set: { ended_at: now() } });
  if (!result.matchedCount) throw new HttpError(404, "This challenge has already ended.");
};
