import { requireUser } from "@/server/auth";
import { col, toPublic } from "@/server/db";
import { route } from "@/server/http";

/** The questions this member has asked, with the answers. Everyone else's stay with the admins. */
export const GET = route(async () => {
  const user = await requireUser();
  const questions = await (await col("questions")).find({ user_id: user.id }).sort({ created_at: -1 }).limit(100).toArray();
  return questions.map((question) => toPublic(question, ["user_id"]));
});
