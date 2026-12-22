import { z } from "zod";
import { MAX_LETTER } from "@/lib/letters";
import { requireAdmin } from "@/server/auth";
import { rateLimit, readBody, route } from "@/server/http";
import { editLetter } from "@/server/letters";

export const maxDuration = 60;

const schema = z.object({
  text: z.string().trim().min(20, "Please add the text of the letter first").max(MAX_LETTER, "This letter is too long for the AI helper. Choose Layout only, or shorten it."),
  level: z.enum(["correct", "polish"]),
  request: z.string().trim().max(1000).default(""),
});

export const POST = route(async (request) => {
  const user = await requireAdmin();
  const body = await readBody(request, schema);
  await rateLimit("letters", user.id, 60, 3600);
  return editLetter(body.text, body.level, body.request);
});
