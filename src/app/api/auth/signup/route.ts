import { z } from "zod";
import { createUser, startSession } from "@/server/auth";
import { emailConfigured, sendEmail, welcomeEmail } from "@/server/email";
import { clientIp, rateLimit, readBody, route } from "@/server/http";
import { fields } from "@/server/resources";
import { after } from "next/server";

const schema = z.object({
  email: fields.email,
  password: z.string().min(8, "Password must be at least 8 characters").max(72, "Password is too long"),
  display_name: z.string().trim().min(2, "Name must be at least 2 characters").max(50, "Name is too long"),
  phone: fields.optional(40),
});

export const POST = route(async (request) => {
  await rateLimit("signup", clientIp(request), 20, 3600);
  const input = await readBody(request, schema);
  const user = await createUser(input);
  await startSession(user._id);
  if (emailConfigured()) {
    after(() => sendEmail(user.email, welcomeEmail(user.display_name)).catch((error) => console.error("Welcome email failed", error)));
  }
});
