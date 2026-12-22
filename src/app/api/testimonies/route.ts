import { z } from "zod";
import { nameOf, requireUser } from "@/server/auth";
import { col, newId, now } from "@/server/db";
import { rateLimit, readBody, route } from "@/server/http";
import { fields } from "@/server/resources";

export const GET = route(async () => {
  const docs = await (await col("testimonies")).find({ approved: true }).sort({ created_at: -1 }).limit(1000).toArray();
  return docs.map((doc) => ({ id: doc._id, name: doc.name, testimony: doc.testimony, amen_count: doc.amen_by?.length ?? 0, created_at: doc.created_at }));
});

export const POST = route(async (request) => {
  const user = await requireUser();
  await rateLimit("create:testimonies", user.id, 5, 600);
  const { testimony } = await readBody(request, z.object({ testimony: fields.text(5000) }));
  // Shown right away, as on the old site.
  await (await col("testimonies")).insertOne({ _id: newId(), user_id: user.id, name: nameOf(user), testimony, approved: true, amen_by: [], created_at: now() });
});
