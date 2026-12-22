import { z } from "zod";
import { isSuperAdmin, requireAdmin } from "@/server/auth";
import { col, now } from "@/server/db";
import { HttpError, readBody, route } from "@/server/http";

export const PUT = route<{ id: string }>(async (request, { id }) => {
  const admin = await requireAdmin();
  const { role } = await readBody(request, z.object({ role: z.enum(["admin", "user"]) }));
  // Keeps at least one admin: nobody can remove their own role.
  if (id === admin.id) throw new HttpError(400, "You can't change your own role. Ask another admin.");
  const users = await col("users");
  const member = await users.findOne({ _id: id });
  if (!member) throw new HttpError(404, "Member not found");
  if (isSuperAdmin(member)) throw new HttpError(403, "The super admin always stays an admin.");
  await users.updateOne({ _id: id }, { $set: { role, updated_at: now() } });
});
