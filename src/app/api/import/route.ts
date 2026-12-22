import { createHash, timingSafeEqual } from "node:crypto";
import { Binary } from "mongodb";
import { z } from "zod";
import { col } from "@/server/db";
import { HttpError, readBody, route } from "@/server/http";

/*
 * TEMPORARY: receives the old site's data from scripts/import-old-data.mjs.
 * It answers only while IMPORT_KEY is set. Delete this folder and that script after the switch.
 */
const COLLECTIONS = ["users", "announcements", "messages", "gallery_images", "blog_posts", "blog_comments", "books", "book_reviews",
  "questions", "contact_submissions", "donations", "visions_dreams", "prayer_requests", "testimonies", "programs", "program_registrations", "files"] as const;

function authorize(request: Request) {
  const digest = (value: string) => createHash("sha256").update(value).digest();
  const expected = process.env.IMPORT_KEY;
  if (!expected || expected.length < 32 || !timingSafeEqual(digest(request.headers.get("x-import-key") ?? ""), digest(expected))) {
    throw new HttpError(404, "Not found");
  }
}

export const GET = route(async (request) => {
  authorize(request);
  const counts: Record<string, number> = {};
  for (const name of [...COLLECTIONS, "file_chunks"]) counts[name] = await (await col(name)).countDocuments();
  return counts;
});

/** Adds records that aren't there yet. Records already on the new site are never overwritten. */
export const POST = route(async (request) => {
  authorize(request);
  const { collection, docs } = await readBody(request, z.object({ collection: z.enum(COLLECTIONS), docs: z.array(z.looseObject({ _id: z.string() })).min(1).max(500) }));
  const result = await (await col(collection)).bulkWrite(
    docs.map(({ _id, ...rest }) => ({ updateOne: { filter: { _id }, update: { $setOnInsert: rest }, upsert: true } })),
  );
  return { added: result.upsertedCount, already_there: result.matchedCount };
});

export const PUT = route(async (request) => {
  authorize(request);
  const fileId = z.uuid().parse(request.nextUrl.searchParams.get("file"));
  const n = z.coerce.number().int().min(0).parse(request.nextUrl.searchParams.get("n"));
  const data = new Binary(new Uint8Array(await request.arrayBuffer()));
  await (await col("file_chunks")).updateOne({ _id: `${fileId}:${n}` }, { $set: { file_id: fileId, n, data } }, { upsert: true });
});
