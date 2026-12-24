import { requireUser } from "@/server/auth";
import { prayOver } from "@/server/birthdays";
import { HttpError, route } from "@/server/http";

export const POST = route<{ id: string }>(async (_request, { id }) => {
  const user = await requireUser();
  if (id === user.id) throw new HttpError(400, "This is for the family to pray for you.");
  if (!(await prayOver(id, user))) throw new HttpError(404, "This birthday has passed.");
});
