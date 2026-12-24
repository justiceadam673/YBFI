import { z } from "zod";
import { requireCornerMember } from "@/server/auth";
import { isCurrentDay } from "@/server/community";
import { readBody, route } from "@/server/http";
import { launchSeason } from "@/server/tracker";

/** A member launches into the season that has begun. */
export const POST = route(async (request) => {
  const user = await requireCornerMember();
  const { day, id } = await readBody(request, z.object({ day: z.string().refine(isCurrentDay, "This is not today. Check the date on your device."), id: z.string() }));
  await launchSeason(user.id, day, id);
});
