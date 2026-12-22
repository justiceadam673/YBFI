import { z } from "zod";
import { requireUser } from "@/server/auth";
import { readBody, route } from "@/server/http";
import { changeLength, removePlan, restartPlan } from "@/server/readingPlans";
import { isDay, isTodayOrYesterday } from "@/lib/dates";

const today = z.string().refine(isTodayOrYesterday, "This is not today. Check the date on your device.");

const input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("length"), today, end_day: z.string().refine(isDay, "Please choose a date") }),
  z.object({ action: z.literal("restart"), today }),
]);

export const PATCH = route<{ id: string }>(async (request, { id }) => {
  const user = await requireUser();
  const body = await readBody(request, input);
  return body.action === "length" ? changeLength(user.id, id, body.today, body.end_day) : restartPlan(user.id, id, body.today);
});

export const DELETE = route<{ id: string }>(async (_request, { id }) => {
  await removePlan((await requireUser()).id, id);
});
