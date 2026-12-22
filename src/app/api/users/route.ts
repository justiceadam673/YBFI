import { requireAdmin } from "@/server/auth";
import { col, toPublic } from "@/server/db";
import { route } from "@/server/http";

export const GET = route(async () => {
  await requireAdmin();
  const users = await (await col("users")).find().sort({ created_at: -1 }).toArray();
  return users.map(({ password_hash, corner_note, corner_asked_at, ...user }) => ({
    ...toPublic(user as typeof users[number]),
    user_id: user._id,
    is_admin: user.role === "admin",
    media_team: user.media_team === true,
    has_password: Boolean(password_hash),
  }));
});
