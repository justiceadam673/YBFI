import { createResetToken, requireAdmin } from "@/server/auth";
import { col } from "@/server/db";
import { siteUrl } from "@/server/email";
import { HttpError, route } from "@/server/http";

/** Makes a single-use link an admin can send to a member who can't sign in. */
export const POST = route<{ id: string }>(async (_request, { id }) => {
  await requireAdmin();
  const member = await (await col("users")).findOne({ _id: id });
  if (!member) throw new HttpError(404, "Member not found");
  if (!member.email) throw new HttpError(400, "This member has no email on file. Add one first.");
  return { url: `${siteUrl()}/reset-password?token=${await createResetToken(id, 72)}`, email: member.email };
});
