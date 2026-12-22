import { z } from "zod";
import { requireUser } from "@/server/auth";
import { readBody, route } from "@/server/http";
import { saveProgress } from "@/server/readingPlans";
import { isTodayOrYesterday } from "@/lib/dates";

const input = z.object({
  day: z.string().refine(isTodayOrYesterday, "This is not today. Check the date on your device."),
  position: z.number().int().min(0),
});

export const POST = route<{ id: string }>(async (request, { id }) => {
  const user = await requireUser();
  const { day, position } = await readBody(request, input);
  return saveProgress(user.id, id, day, position);
});
