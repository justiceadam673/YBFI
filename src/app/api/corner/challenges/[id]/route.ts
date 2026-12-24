import { requireCornerAdmin } from "@/server/auth";
import { closeChallenge } from "@/server/challenges";
import { route } from "@/server/http";
import { endChallengePlans } from "@/server/readingPlans";

export const DELETE = route<{ id: string }>(async (_request, { id }) => {
  await requireCornerAdmin();
  await closeChallenge(id);
  await endChallengePlans(id);
});
