import { z } from "zod";
import { nameOf, requireUser } from "@/server/auth";
import { addEncouragement } from "@/server/community";
import { HttpError, rateLimit, readBody, route } from "@/server/http";
import { fields } from "@/server/resources";
import { LIMITS } from "@/lib/community";

export const POST = route<{ id: string }>(async (request, { id }) => {
  const user = await requireUser();
  await rateLimit("create:prayer_encouragements", user.id, 20, 600);
  const { text } = await readBody(request, z.object({ text: fields.text(LIMITS.encouragement) }));
  const found = await addEncouragement(id, { id: user.id, name: nameOf(user) }, text);
  if (!found) throw new HttpError(404, "That prayer request is no longer here.");
});
