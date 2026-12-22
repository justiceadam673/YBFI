import "server-only";
import { messageNotes } from "@/data/messageNotes";
import type { ListeningStatus, Notes } from "@/lib/teachings";
import type { Paragraph } from "@/lib/transcript";
import { col, now, type Doc } from "./db";
import { HttpError } from "./http";
import { transcribePart, writeNotes } from "./listen";
import { withParts } from "./recording";
import { nextRecording, STUCK_MS } from "./recordings";

/*
 * Turns recordings into text and writes their notes, one recording at a time. What is finished is kept, so a run
 * that ends early goes on where it stopped.
 */
/** The route has 300 seconds. After this long nothing new is begun. */
const RUN_MS = 190_000;
const AT_ONCE = 3;
const BUSY_WAIT_MS = 15_000;
/** After this many refusals in a row the rest is left to a later run. */
const MAX_MISSES = 12;
/** Notes take up to two minutes and are written in one go, so they are begun only while there is time. */
const NOTES_MS = 40_000;
/** Runs that may fail before a recording is given up. Google being busy is not a failure. */
const MAX_TRIES = 5;

async function claim(id: string): Promise<Doc | null> {
  const transcripts = await col("transcripts");
  await transcripts.updateOne({ _id: id }, { $setOnInsert: { status: "waiting", parts: [], tries: 0, updated_at: now() } }, { upsert: true });
  return transcripts.findOneAndUpdate(
    { _id: id, $or: [{ status: "waiting" }, { status: "working", claimed_at: { $lt: new Date(Date.now() - STUCK_MS) } }] },
    { $set: { status: "working", claimed_at: new Date(), updated_at: now() } },
    { returnDocument: "after" },
  );
}

/** Works through the recordings that are left until time runs out. */
export async function listenToWaiting() {
  // Previews share the live database, and their code may be old or unfinished.
  if (!process.env.GEMINI_API_KEY || process.env.VERCEL_ENV === "preview") return;
  const until = Date.now() + RUN_MS;
  while (Date.now() < until) {
    const id = await nextRecording();
    const job = id && (await claim(id));
    if (!job || !(await listenTo(job, until))) return;
  }
}

/** Gives true when the recording is finished with, and false when the rest has to wait for another run. */
async function listenTo(job: Doc, until: number): Promise<boolean> {
  const transcripts = await col("transcripts");
  const save = (fields: object, unset: object = {}) => transcripts.updateOne({ _id: job._id }, { $set: { ...fields, updated_at: now() }, $unset: { claimed_at: "", ...unset } });
  const message = await (await col("messages")).findOne({ _id: job._id });
  if (!message) {
    await transcripts.deleteOne({ _id: job._id });
    return true;
  }
  try {
    let parts: Paragraph[] = job.parts ?? [];
    if (!job.heard) {
      const done: Record<string, Paragraph[]> = job.pieces ?? {};
      const complete = await withParts(message.audio_url, async (count, read) => {
        const left = Array.from({ length: count }, (_, n) => n).filter((n) => !done[n]);
        let misses = 0;
        await Promise.all(Array.from({ length: AT_ONCE }, async () => {
          for (let n = left.shift(); n !== undefined && Date.now() < until; n = left.shift()) {
            const heard = await transcribePart(await read(n), n);
            if (!heard) {
              // Google is busy, or the free allowance of this minute is spent.
              if (++misses > MAX_MISSES) return;
              left.push(n);
              await new Promise((resolve) => setTimeout(resolve, BUSY_WAIT_MS));
              continue;
            }
            misses = 0;
            done[n] = heard;
            await transcripts.updateOne({ _id: job._id }, { $set: { [`pieces.${n}`]: heard } });
          }
        }));
        return Object.keys(done).length === count ? count : 0;
      });
      if (!complete) return await later(0);
      parts = Array.from({ length: complete }, (_, n) => done[n]).flat();
      const kept = await transcripts.updateOne({ _id: job._id }, { $set: { parts, heard: true, updated_at: now() }, $unset: { pieces: "" } });
      // The message was deleted, or got another recording, in the meantime.
      if (!kept.matchedCount) return true;
    }
    const notes = await col("message_notes");
    const written = job._id in messageNotes || (await notes.findOne({ _id: job._id }, { projection: { _id: 1 } }));
    if (job.rewrite || !written) {
      if (Date.now() > until - NOTES_MS) return await later(0);
      const fresh: Notes = await writeNotes(message.title, message.speaker ?? null, parts);
      await notes.updateOne({ _id: job._id }, { $set: { ...fresh, by: "ai", updated_at: now() } }, { upsert: true });
    }
    await save({ status: "done" satisfies ListeningStatus }, { tries: "", rewrite: "", error: "" });
    return true;
  } catch (error) {
    if (error instanceof HttpError && error.status === 503) return await later(0);
    console.error(`Listening to message ${job._id} failed`, error);
    return await later(1);
  }

  /** Leaves the rest to another run. */
  async function later(failures: number) {
    const tries = (job.tries ?? 0) + failures;
    if (tries < MAX_TRIES) await save({ status: "waiting", tries });
    else await save({ status: "failed", tries, error: "Google's AI could not listen to this recording. You can try again, or write the notes yourself." });
    return tries >= MAX_TRIES;
  }
}
