import { z } from "zod";
import { requireUser } from "@/server/auth";
import { addWish } from "@/server/birthdays";
import { HttpError, rateLimit, readBody, route } from "@/server/http";
import { fields } from "@/server/resources";
import { WISH_LIMIT } from "@/lib/birthdays";

export const POST = route<{ id: string }>(async (request, { id }) => {
  const user = await requireUser();
  await rateLimit("create:birthday_wishes", user.id, 20, 600);
  const { text } = await readBody(request, z.object({ text: fields.text(WISH_LIMIT) }));
  if (!(await addWish(id, user, text))) throw new HttpError(404, "This birthday has passed.");
});
