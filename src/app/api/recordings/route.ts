import type { ListeningStatus } from "@/lib/teachings";
import { requireAdmin } from "@/server/auth";
import { col } from "@/server/db";
import { route } from "@/server/http";

/** How far the text and notes of each recording are, by message id. */
export const GET = route(async () => {
  await requireAdmin();
  const docs = await (await col("transcripts")).find({}, { projection: { status: 1 } }).toArray();
  return Object.fromEntries(docs.map((doc) => [doc._id, doc.status as ListeningStatus]));
});
