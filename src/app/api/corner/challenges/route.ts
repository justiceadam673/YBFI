import { z } from "zod";
import { requireCornerAdmin } from "@/server/auth";
import { addChallenge } from "@/server/challenges";
import { isCurrentDay } from "@/server/community";
import { listCornerIds } from "@/server/corner";
import { readBody, route } from "@/server/http";
import { listPlans } from "@/server/readingPlans";
import { CHALLENGE_LIMITS, type Challenge } from "@/lib/challenges";
import { isDay } from "@/lib/dates";
import { BIBLE_SCOPES } from "@/lib/readingPlans";

const scopes = BIBLE_SCOPES.map((scope) => scope.key).filter((key) => key !== "custom") as [Challenge["scope"], ...Challenge["scope"][]];

const input = z.object({
  scope: z.enum(scopes),
  start_day: z.string().refine((day) => isDay(day) && (isCurrentDay(day) || Date.parse(day) > Date.now()), "Please choose today or a later day."),
  months: z.number("Please enter the number of months").int().min(1, "Please choose at least one month").max(CHALLENGE_LIMITS.months),
  monthly: z.boolean(),
});

/** Sets Bible reading for everyone in the Corner. */
export const POST = route(async (request) => {
  const user = await requireCornerAdmin();
  await addChallenge(user.id, await readBody(request, input));
  // Listing someone's plans adds those of the challenges. Doing it now gives everyone the same first day.
  await Promise.all((await listCornerIds()).map(listPlans));
});
