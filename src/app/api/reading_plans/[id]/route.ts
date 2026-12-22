import { z } from "zod";
import { requireCornerMember } from "@/server/auth";
import { isCurrentDay } from "@/server/community";
import { readBody, route } from "@/server/http";
import { changeLength, removePlan, stopPlan } from "@/server/readingPlans";
import { isDay } from "@/lib/dates";
import { LEAST_WORDS, MOST_WORDS } from "@/lib/readingPlans";

const reason = z.string().trim().max(MOST_WORDS);

const input = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("length"),
    today: z.string().refine(isCurrentDay, "This is not today. Check the date on your device."),
    end_day: z.string().refine(isDay, "Please choose a date"),
    reason: reason.default(""),
  }),
  z.object({ action: z.literal("stop"), reason: reason.min(LEAST_WORDS.reason, "Please write why you are stopping.") }),
]);

export const PATCH = route<{ id: string }>(async (request, { id }) => {
  const user = await requireCornerMember();
  const body = await readBody(request, input);
  return body.action === "length" ? changeLength(user.id, id, body.today, body.end_day, body.reason) : stopPlan(user.id, id, body.reason);
});

export const DELETE = route<{ id: string }>(async (_request, { id }) => {
  await removePlan((await requireCornerMember()).id, id);
});
