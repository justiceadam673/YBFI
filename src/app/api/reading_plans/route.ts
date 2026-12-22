import { requireUser } from "@/server/auth";
import { planInput } from "@/server/cornerInput";
import { readBody, route } from "@/server/http";
import { addPlan, listPlans } from "@/server/readingPlans";

export const GET = route(async () => listPlans((await requireUser()).id));

export const POST = route(async (request) => {
  const user = await requireUser();
  return addPlan(user.id, await readBody(request, planInput));
});
