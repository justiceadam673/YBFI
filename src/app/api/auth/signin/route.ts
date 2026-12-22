import { z } from "zod";
import { checkPassword, startSession } from "@/server/auth";
import { col } from "@/server/db";
import { clientIp, HttpError, rateLimit, readBody, route } from "@/server/http";
import { fields } from "@/server/resources";

const schema = z.object({ email: fields.email, password: z.string().min(1).max(200) });

export const POST = route(async (request) => {
  const { email, password } = await readBody(request, schema);
  await rateLimit("signin-ip", clientIp(request), 60, 900);
  await rateLimit("signin-email", email, 10, 900);
  const user = await (await col("users")).findOne({ email });
  if (!(await checkPassword(password, user?.password_hash))) {
    throw new HttpError(401, "Email or password is incorrect. Please try again.");
  }
  await startSession(user!._id);
});
