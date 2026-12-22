import { z } from "zod";
import { redeemResetToken, startSession } from "@/server/auth";
import { clientIp, rateLimit, readBody, route } from "@/server/http";

const schema = z.object({
  token: z.string().min(20).max(100),
  password: z.string().min(8, "Password must be at least 8 characters").max(72, "Password is too long"),
});

export const POST = route(async (request) => {
  await rateLimit("reset", clientIp(request), 20, 3600);
  const { token, password } = await readBody(request, schema);
  await startSession(await redeemResetToken(token, password));
});
