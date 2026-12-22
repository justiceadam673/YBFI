import { z } from "zod";
import { getCurrentUser, nameOf, requireUser } from "@/server/auth";
import { col, newId, now, type Doc } from "@/server/db";
import { rateLimit, readBody, route } from "@/server/http";
import { fields } from "@/server/resources";

/** Never includes user_id, and never the real name behind an anonymous request. */
const view = (doc: Doc, viewerId?: string) => ({
  id: doc._id,
  name: doc.is_anonymous ? "Anonymous" : doc.name,
  prayer: doc.prayer,
  is_anonymous: doc.is_anonymous,
  prayer_count: (doc.legacy_prayer_count ?? 0) + (doc.prayed_by?.length ?? 0),
  prayed: Boolean(viewerId && doc.prayed_by?.includes(viewerId)),
  status: doc.status ?? "open",
  created_at: doc.created_at,
});

export const GET = route(async () => {
  const user = await getCurrentUser();
  const docs = await (await col("prayer_requests")).find().sort({ created_at: -1 }).limit(1000).toArray();
  return docs.map((doc) => view(doc, user?.id));
});

export const POST = route(async (request) => {
  const user = await requireUser();
  await rateLimit("create:prayer_requests", user.id, 10, 600);
  const input = await readBody(request, z.object({ prayer: fields.text(5000), is_anonymous: z.boolean().default(false) }));
  const doc = {
    _id: newId(), user_id: user.id, name: input.is_anonymous ? "Anonymous" : nameOf(user), ...input,
    legacy_prayer_count: 0, prayed_by: [], status: "open", answer_note: null, answered_at: null, created_at: now(),
  };
  await (await col("prayer_requests")).insertOne(doc);
  return view(doc, user.id);
});
