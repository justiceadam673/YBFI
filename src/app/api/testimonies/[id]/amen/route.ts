import { z } from "zod";
import { requireUser } from "@/server/auth";
import { setAmen } from "@/server/community";
import { HttpError, readBody, route } from "@/server/http";

export const POST = route<{ id: string }>(async (request, { id }) => {
  const user = await requireUser();
  const { amen } = await readBody(request, z.object({ amen: z.boolean() }));
  if (!(await setAmen(id, user.id, amen))) throw new HttpError(404, "That testimony is no longer here.");
});
