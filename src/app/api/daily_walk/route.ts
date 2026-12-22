import { z } from "zod";
import { DAILY_STEPS } from "@/lib/dailyWalk";
import { requireUser } from "@/server/auth";
import { addDailyStep, isCurrentDay } from "@/server/community";
import { readBody, route } from "@/server/http";

const input = z.object({
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isCurrentDay, "This is not today. Check the date on your device."),
  step: z.enum(DAILY_STEPS),
});

export const POST = route(async (request) => {
  const user = await requireUser();
  const { day, step } = await readBody(request, input);
  await addDailyStep(user.id, day, step);
});
