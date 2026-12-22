import { z } from "zod";
import { checkPassword, endAllSessions, getAccount, hashPassword, startSession } from "@/server/auth";
import { col, now } from "@/server/db";
import { HttpError, rateLimit, readBody, route } from "@/server/http";

const schema = z.object({
  current: z.string().min(1, "Please enter your current password").max(200),
  password: z.string().min(8, "Password must be at least 8 characters").max(72, "Password is too long"),
});

/** Changes the password of the signed-in member and signs out their other devices. */
export const POST = route(async (request) => {
  const account = await getAccount();
  if (!account) throw new HttpError(401, "Please sign in first.");
  await rateLimit("change-password", account._id, 10, 900);
  const { current, password } = await readBody(request, schema);
  if (!(await checkPassword(current, account.password_hash))) throw new HttpError(400, "Your current password is not correct.");
  await (await col("users")).updateOne({ _id: account._id }, { $set: { password_hash: await hashPassword(password), updated_at: now() } });
  // A reset link sent earlier must not undo this.
  await (await col("password_resets")).deleteMany({ user_id: account._id });
  await endAllSessions(account._id);
  await startSession(account._id);
});
