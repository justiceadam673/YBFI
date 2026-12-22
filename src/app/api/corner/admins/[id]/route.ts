import { z } from "zod";
import { requireSuperAdmin } from "@/server/auth";
import { col, now } from "@/server/db";
import { HttpError, readBody, route } from "@/server/http";

/** Lets someone follow the members of Billionaire's Corner, or stops them. */
export const PUT = route<{ id: string }>(async (request, { id }) => {
  await requireSuperAdmin();
  const { admin } = await readBody(request, z.object({ admin: z.boolean() }));
  const result = await (await col("users")).updateOne({ _id: id }, { $set: { corner_admin: admin, updated_at: now(), ...(admin && { corner_access: "approved" }) } });
  if (!result.matchedCount) throw new HttpError(404, "Member not found");
});
