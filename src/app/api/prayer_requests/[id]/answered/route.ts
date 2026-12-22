import { z } from "zod";
import { requireUser } from "@/server/auth";
import { markAnswered } from "@/server/community";
import { HttpError, readBody, route } from "@/server/http";
import { LIMITS } from "@/lib/community";

export const POST = route<{ id: string }>(async (request, { id }) => {
  const user = await requireUser();
  const { note } = await readBody(request, z.object({ note: z.string().trim().max(LIMITS.answer).default("") }));
  if (!(await markAnswered(id, user.id, note))) {
    throw new HttpError(403, "Only the person who asked can mark this as answered.");
  }
});
