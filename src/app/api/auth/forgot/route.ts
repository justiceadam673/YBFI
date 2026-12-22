import { after } from "next/server";
import { z } from "zod";
import { createResetToken } from "@/server/auth";
import { col } from "@/server/db";
import { emailConfigured, resetEmail, sendEmail } from "@/server/email";
import { clientIp, HttpError, rateLimit, readBody, route } from "@/server/http";
import { fields } from "@/server/resources";

export const POST = route(async (request) => {
  const { email } = await readBody(request, z.object({ email: fields.email }));
  await rateLimit("forgot-ip", clientIp(request), 20, 3600);
  await rateLimit("forgot-email", email, 3, 3600);
  if (!emailConfigured()) throw new HttpError(503, "Password emails are not set up yet. Please ask an admin for a password link.");
  // The answer is the same whether or not the account exists.
  after(async () => {
    const user = await (await col("users")).findOne({ email });
    if (!user) return;
    const token = await createResetToken(user._id, 1);
    await sendEmail(email, resetEmail(user.display_name || "there", token)).catch((error) => console.error("Reset email failed", error));
  });
});
