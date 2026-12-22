import { z } from "zod";
import { getCurrentUser, nameOf, requireUser } from "@/server/auth";
import { addTestimony, listTestimonies } from "@/server/community";
import { rateLimit, readBody, route } from "@/server/http";
import { fields } from "@/server/resources";
import { LIMITS } from "@/lib/community";

export const GET = route(async () => {
  return listTestimonies(await getCurrentUser());
});

export const POST = route(async (request) => {
  const user = await requireUser();
  await rateLimit("create:testimonies", user.id, 5, 600);
  const { testimony } = await readBody(request, z.object({ testimony: fields.text(LIMITS.testimony) }));
  await addTestimony({ id: user.id, name: nameOf(user) }, testimony);
});
