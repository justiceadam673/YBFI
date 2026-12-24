import { requireUser } from "@/server/auth";
import { removeWish } from "@/server/birthdays";
import { HttpError, route } from "@/server/http";

export const DELETE = route<{ id: string; wish: string }>(async (_request, { id, wish }) => {
  const result = await removeWish(id, wish, await requireUser());
  if (result === "missing") throw new HttpError(404, "That wish is no longer here.");
  if (result === "refused") throw new HttpError(403, "You can only remove what you wrote yourself.");
});
