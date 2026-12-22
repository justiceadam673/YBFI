import { requireSuperAdmin } from "@/server/auth";
import { route } from "@/server/http";
import { listNotes } from "@/server/readingPlans";

export const GET = route<{ id: string; plan: string }>(async (_request, { id, plan }) => {
  await requireSuperAdmin();
  return listNotes(id, plan);
});
