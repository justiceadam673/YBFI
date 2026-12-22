import { z } from "zod";
import { requireAdmin } from "@/server/auth";
import { col, now } from "@/server/db";
import { HttpError, readBody, route } from "@/server/http";

export const PUT = route<{ id: string }>(async (request, { id }) => {
  const admin = await requireAdmin();
  const { role } = await readBody(request, z.object({ role: z.enum(["admin", "user"]) }));
  // Keeps at least one admin: nobody can remove their own role.
  if (id === admin.id) throw new HttpError(400, "You can't change your own role. Ask another admin.");
  const result = await (await col("users")).updateOne({ _id: id }, { $set: { role, updated_at: now() } });
  if (!result.matchedCount) throw new HttpError(404, "Member not found");
});
