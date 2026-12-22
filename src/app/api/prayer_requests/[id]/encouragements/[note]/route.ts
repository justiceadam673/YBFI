import { requireUser } from "@/server/auth";
import { removeEncouragement } from "@/server/community";
import { HttpError, route } from "@/server/http";

export const DELETE = route<{ id: string; note: string }>(async (_request, { id, note }) => {
  const result = await removeEncouragement(id, note, await requireUser());
  if (result === "missing") throw new HttpError(404, "That encouragement is no longer here.");
  if (result === "refused") throw new HttpError(403, "You can only remove what you wrote yourself.");
});
