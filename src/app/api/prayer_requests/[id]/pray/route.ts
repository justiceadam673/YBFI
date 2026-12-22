import { requireUser } from "@/server/auth";
import { prayFor } from "@/server/community";
import { HttpError, route } from "@/server/http";

export const POST = route<{ id: string }>(async (_request, { id }) => {
  const user = await requireUser();
  if (!(await prayFor(id, user.id))) throw new HttpError(404, "That prayer request is no longer here.");
});
