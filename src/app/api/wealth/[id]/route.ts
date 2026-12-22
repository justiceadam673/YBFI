import { requireCornerMember } from "@/server/auth";
import { route } from "@/server/http";
import { removeEntry } from "@/server/wealth";

export const DELETE = route<{ id: string }>(async (_request, { id }) => {
  await removeEntry((await requireCornerMember()).id, id);
});
