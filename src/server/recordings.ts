import "server-only";
import { col, now } from "./db";
import { siteUrl } from "./email";

/**
 * Every recording on the Messages page is turned into text, and notes are written from it for GospelBuddy.
 * The text is kept in `transcripts` ({ _id: message id, status, parts: [{ at, text }] }) and the notes in `message_notes`.
 * This file asks for the work; listener.ts does it, in the route src/app/api/recordings/run.
 */
/** A run that has been silent for this long was cut off. */
export const STUCK_MS = 6 * 60_000;

/** Asks for the text of a recording that has none yet, ahead of the others. The work happens in another request. */
export async function requestTranscript(messageId: string) {
  const transcripts = await col("transcripts");
  await transcripts.updateOne(
    { _id: messageId, status: { $nin: ["working", "done"] } },
    { $set: { status: "waiting", tries: 0, asked_at: now(), updated_at: now() }, $unset: { error: "" }, $setOnInsert: { parts: [] } },
    { upsert: true },
  ).catch((error) => {
    // It exists and is being worked on, or is done.
    if (error?.code !== 11000) throw error;
  });
  await wakeListener();
}

/** Has the notes written anew from the text, or first the text if there is none. Notes an admin wrote are replaced only by this. */
export async function rewriteNotes(messageId: string) {
  await (await col("transcripts")).updateOne(
    { _id: messageId },
    { $set: { status: "waiting", rewrite: true, tries: 0, asked_at: now(), updated_at: now() }, $unset: { error: "", claimed_at: "" }, $setOnInsert: { parts: [] } },
    { upsert: true },
  );
  await wakeListener();
}

/** Removes the text and notes of a recording that was deleted or replaced. */
export async function forgetRecording(messageId: string) {
  await Promise.all([(await col("transcripts")).deleteOne({ _id: messageId }), (await col("message_notes")).deleteOne({ _id: messageId })]);
}

let lastWoken = 0;

/** Starts the work in a request of its own, which goes on after it has answered. */
export async function wakeListener() {
  lastWoken = Date.now();
  await fetch(new URL("/api/recordings/run", siteUrl()), { method: "POST", signal: AbortSignal.timeout(10_000) }).catch((error) => console.error("Could not wake the listener", error));
}

/** Goes on with recordings that are left, when someone visits. Asks at most every two minutes on each server. */
export async function wakeListenerIfNeeded() {
  if (!process.env.GEMINI_API_KEY || Date.now() - lastWoken < 2 * 60_000) return;
  lastWoken = Date.now();
  if (await nextRecording()) await wakeListener();
}

/** The recording to work on next: the one asked for last, then one left waiting, then the newest without any text. */
export async function nextRecording(): Promise<string | null> {
  const transcripts = await col("transcripts");
  const stuckBefore = new Date(Date.now() - STUCK_MS);
  if (await transcripts.findOne({ status: "working", claimed_at: { $gte: stuckBefore } }, { projection: { _id: 1 } })) return null;
  const waiting = await transcripts
    .find({ $or: [{ status: "waiting" }, { status: "working", claimed_at: { $lt: stuckBefore } }] }, { projection: { _id: 1 } })
    .sort({ asked_at: -1 }).limit(1).next();
  if (waiting) return waiting._id;
  const known = (await transcripts.find({}, { projection: { _id: 1 } }).toArray()).map((doc) => doc._id);
  const fresh = await (await col("messages")).find({ _id: { $nin: known } }, { projection: { _id: 1 } }).sort({ created_at: -1 }).limit(1).next();
  return fresh?._id ?? null;
}
