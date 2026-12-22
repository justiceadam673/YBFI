import { z } from "zod";
import { requireAdmin } from "@/server/auth";
import { col, now } from "@/server/db";
import { HttpError, readBody, route } from "@/server/http";

/** Adds someone to the media team or takes them off it. */
export const PUT = route<{ id: string }>(async (request, { id }) => {
  await requireAdmin();
  const { member } = await readBody(request, z.object({ member: z.boolean() }));
  const result = await (await col("users")).updateOne({ _id: id }, { $set: { media_team: member, updated_at: now() } });
  if (!result.matchedCount) throw new HttpError(404, "Member not found");
});
