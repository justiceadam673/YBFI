import { after } from "next/server";
import { z } from "zod";
import { messageNotes } from "@/data/messageNotes";
import { MAX_POINT_CHARS, MAX_POINTS, MAX_SUMMARY_CHARS, type ListeningStatus } from "@/lib/teachings";
import { requireAdmin } from "@/server/auth";
import { col, now } from "@/server/db";
import { HttpError, readBody, route } from "@/server/http";
import { rewriteNotes, wakeListenerIfNeeded } from "@/server/recordings";

type Params = { id: string };

async function findMessage(id: string) {
  const message = await (await col("messages")).findOne({ _id: id }, { projection: { speaker: 1 } });
  if (!message) throw new HttpError(404, "This message is no longer on the site.");
  return message;
}

/** The notes GospelBuddy answers from, for an admin to read and correct. */
export const GET = route<Params>(async (_request, { id }) => {
  await requireAdmin();
  await findMessage(id);
  const [transcript, saved] = await Promise.all([
    (await col("transcripts")).findOne({ _id: id }, { projection: { status: 1, error: 1 } }),
    (await col("message_notes")).findOne({ _id: id }),
  ]);
  if (transcript?.status !== "done") after(() => wakeListenerIfNeeded().catch((error) => console.error("Looking for recordings to listen to failed", error)));
  const notes = saved ?? messageNotes[id];
  return {
    status: (transcript?.status ?? "none") as ListeningStatus,
    error: transcript?.error ?? null,
    notes: notes ? { summary: notes.summary, points: notes.points } : null,
  };
});

const input = z.object({
  summary: z.string().trim().max(MAX_SUMMARY_CHARS),
  points: z.array(z.tuple([z.number().int().min(0).max(86_400), z.string().trim().min(1, "A point has no text").max(MAX_POINT_CHARS)])).max(MAX_POINTS, `Please keep to ${MAX_POINTS} points`),
});

export const PUT = route<Params>(async (request, { id }) => {
  await requireAdmin();
  const message = await findMessage(id);
  const { summary, points } = await readBody(request, input);
  points.sort((a, b) => a[0] - b[0]);
  await (await col("message_notes")).updateOne(
    { _id: id },
    { $set: { speaker: message.speaker ?? messageNotes[id]?.speaker ?? null, summary, points, by: "admin", updated_at: now() } },
    { upsert: true },
  );
});

/** Has the AI write the notes anew. */
export const POST = route<Params>(async (_request, { id }) => {
  await requireAdmin();
  await findMessage(id);
  if (!process.env.GEMINI_API_KEY) throw new HttpError(503, "The AI helper is not set up yet.");
  await rewriteNotes(id);
});
