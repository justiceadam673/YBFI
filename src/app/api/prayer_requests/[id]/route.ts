import { requireUser } from "@/server/auth";
import { removePrayer } from "@/server/community";
import { HttpError, route } from "@/server/http";

export const DELETE = route<{ id: string }>(async (_request, { id }) => {
  const result = await removePrayer(id, await requireUser());
  if (result === "missing") throw new HttpError(404, "That prayer request is no longer here.");
  if (result === "refused") throw new HttpError(403, "You can only remove what you wrote yourself.");
});
