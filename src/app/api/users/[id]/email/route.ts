import { z } from "zod";
import { requireAdmin } from "@/server/auth";
import { col, now } from "@/server/db";
import { HttpError, readBody, route } from "@/server/http";
import { fields } from "@/server/resources";

/** Sets the email of a member whose email didn't come over from the old system. */
export const PUT = route<{ id: string }>(async (request, { id }) => {
  await requireAdmin();
  const { email } = await readBody(request, z.object({ email: fields.email }));
  try {
    const result = await (await col("users")).updateOne({ _id: id, $or: [{ email: null }, { email: { $exists: false } }] }, { $set: { email, updated_at: now() } });
    if (!result.matchedCount) throw new HttpError(400, "This member already has an email.");
  } catch (error: any) {
    if (error?.code === 11000) throw new HttpError(409, "Another member already uses this email.");
    throw error;
  }
});
