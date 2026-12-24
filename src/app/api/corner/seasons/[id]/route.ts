import { requireSuperAdmin } from "@/server/auth";
import { route } from "@/server/http";
import { removeSeason } from "@/server/seasons";

export const DELETE = route<{ id: string }>(async (_request, { id }) => {
  await requireSuperAdmin();
  await removeSeason(id);
});
