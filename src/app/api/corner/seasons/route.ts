import { z } from "zod";
import { requireSuperAdmin } from "@/server/auth";
import { readBody, route } from "@/server/http";
import { fields } from "@/server/resources";
import { addSeason } from "@/server/seasons";
import { isDay } from "@/lib/dates";

/** Plans the day when every streak in Billionaire's Corner starts again. */
export const POST = route(async (request) => {
  await requireSuperAdmin();
  const { name, start_day } = await readBody(request, z.object({ name: fields.text(80), start_day: z.string().refine(isDay, "Please choose a date") }));
  await addSeason(name, start_day);
});
