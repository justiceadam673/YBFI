import { z } from "zod";
import { nameOf, requireUser } from "@/server/auth";
import { addPrayer, listPrayers } from "@/server/community";
import { rateLimit, readBody, route } from "@/server/http";
import { fields } from "@/server/resources";
import { LIMITS } from "@/lib/community";

export const GET = route(async () => {
  const user = await requireUser();
  return listPrayers(user);
});

export const POST = route(async (request) => {
  const user = await requireUser();
  await rateLimit("create:prayer_requests", user.id, 10, 600);
  const input = await readBody(
    request,
    z.object({ prayer: fields.text(LIMITS.prayer), is_anonymous: z.boolean().default(false) })
  );
  return addPrayer({ id: user.id, role: user.role, name: nameOf(user) }, input.prayer, input.is_anonymous);
});
