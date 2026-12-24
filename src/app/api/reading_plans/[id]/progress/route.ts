import { z } from "zod";
import { requireCornerMember } from "@/server/auth";
import { isCurrentDay } from "@/server/community";
import { readBody, route } from "@/server/http";
import { saveProgress } from "@/server/readingPlans";
import { requireOpenDay } from "@/server/tracker";
import { MOST_WORDS } from "@/lib/readingPlans";

const input = z.object({
  day: z.string().refine(isCurrentDay, "This is not today. Check the date on your device."),
  position: z.number().int().min(0),
  note: z.string().trim().max(MOST_WORDS).default(""),
});

export const POST = route<{ id: string }>(async (request, { id }) => {
  const user = await requireCornerMember();
  const { day, position, note } = await readBody(request, input);
  await requireOpenDay(user.id, day);
  return saveProgress(user.id, id, day, position, note);
});
