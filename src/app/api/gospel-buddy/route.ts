import { z } from "zod";
import { SOURCE_MARK } from "@/lib/teachings";
import { requireUser } from "@/server/auth";
import { askGospelBuddy } from "@/server/gospelBuddy";
import { rateLimit, readBody, route } from "@/server/http";

export const maxDuration = 60;

const OLD_MARKS = new RegExp(`\\s?${SOURCE_MARK.source}`, "g");

const schema = z.object({
  message: z.string().trim().min(1).max(4000),
  mode: z.string().max(40),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(30_000) })).max(10).default([]),
});

export const POST = route(async (request) => {
  const user = await requireUser();
  await rateLimit("ai", user.id, 30, 3600);
  const { message, mode, history } = await readBody(request, schema);
  // A conversation sent to the AI has to open with the person.
  const firstUser = history.findIndex((m) => m.role === "user");
  // Source numbers belong to the old answer, so the AI should not see and copy them.
  const context = firstUser < 0 ? [] : history.slice(firstUser).map((m) => ({ ...m, content: m.content.replace(OLD_MARKS, "") || "..." }));
  return askGospelBuddy(mode, [...context, { role: "user", content: message }]);
});
