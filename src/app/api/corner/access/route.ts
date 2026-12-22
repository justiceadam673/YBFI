import { after } from "next/server";
import { z } from "zod";
import { alertTeam } from "@/server/alerts";
import { nameOf, requireUser } from "@/server/auth";
import { askToJoin } from "@/server/corner";
import { rateLimit, readBody, route } from "@/server/http";
import { fields } from "@/server/resources";

/** A member asks to join Billionaire's Corner. */
export const POST = route(async (request) => {
  const user = await requireUser();
  await rateLimit("corner-ask", user.id, 5, 3600);
  const { note } = await readBody(request, z.object({ note: fields.optional(1000) }));
  if (await askToJoin(user, note)) {
    after(() => alertTeam("corner_requests", { _id: user.id, name: nameOf(user), note }).catch((error) => console.error("Telling the team by email failed", error)));
  }
});
