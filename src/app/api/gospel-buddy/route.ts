import { z } from "zod";
import { askAi, gospelBuddyPrompts } from "@/server/ai";
import { requireUser } from "@/server/auth";
import { rateLimit, readBody, route } from "@/server/http";

export const maxDuration = 60;

const schema = z.object({
  message: z.string().trim().min(1).max(4000),
  mode: z.string().max(40),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(30_000) })).max(10).default([]),
});

export const POST = route(async (request) => {
  const user = await requireUser();
  await rateLimit("ai", user.id, 30, 3600);
  const { message, mode, history } = await readBody(request, schema);
  const prompt = Object.hasOwn(gospelBuddyPrompts, mode) ? gospelBuddyPrompts[mode] : gospelBuddyPrompts.questions;
  // A conversation sent to the AI has to open with the person.
  const firstUser = history.findIndex((m) => m.role === "user");
  const context = firstUser < 0 ? [] : history.slice(firstUser);
  return { response: await askAi(prompt, [...context, { role: "user", content: message }], { maxTokens: 8192 }) };
});
