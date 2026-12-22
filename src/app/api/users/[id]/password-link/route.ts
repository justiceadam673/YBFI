import { cornerRole, createResetToken, requireAdmin } from "@/server/auth";
import { col } from "@/server/db";
import { siteUrl } from "@/server/email";
import { HttpError, route } from "@/server/http";
import { isInCorner } from "@/server/tracker";

/** Makes a single-use link an admin can send to a member who can't sign in. */
export const POST = route<{ id: string }>(async (_request, { id }) => {
  const admin = await requireAdmin();
  const member = await (await col("users")).findOne({ _id: id });
  if (!member) throw new HttpError(404, "Member not found");
  if (!member.email) throw new HttpError(400, "This member has no email on file. Add one first.");
  // Whoever holds the link can sign in as the member and read what only the super admin may see.
  if (admin.corner_role !== "super" && (cornerRole(member) || (await isInCorner(id)))) {
    throw new HttpError(403, "This member is in Billionaire's Corner, so only the super admin can make their link. They can also use \"Forgot password\" on the sign-in page.");
  }
  return { url: `${siteUrl()}/reset-password?token=${await createResetToken(id, 72)}`, email: member.email };
});
