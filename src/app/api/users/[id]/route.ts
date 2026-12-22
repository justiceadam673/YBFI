import { deleteAccount } from "@/server/accounts";
import { isAdmin, requireAdmin } from "@/server/auth";
import { col } from "@/server/db";
import { HttpError, route } from "@/server/http";

/** An admin deletes someone's account with everything in it. */
export const DELETE = route<{ id: string }>(async (_request, { id }) => {
  const admin = await requireAdmin();
  // They have to enter their password for that, on their own Profile page.
  if (id === admin.id) throw new HttpError(400, "Delete your own account on your Profile page.");
  const account = await (await col("users")).findOne({ _id: id });
  if (!account) throw new HttpError(404, "Member not found");
  if (isAdmin(account) && admin.corner_role !== "super") throw new HttpError(403, "Only the super admin can delete an admin's account.");
  await deleteAccount(account);
});
