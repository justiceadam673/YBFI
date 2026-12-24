import { requireUser } from "@/server/auth";
import { markSeen } from "@/server/birthdays";
import { HttpError, route } from "@/server/http";

/** The celebration was shown, so it doesn't open by itself again. */
export const POST = route<{ id: string }>(async (_request, { id }) => {
  if (!(await markSeen(id, await requireUser()))) throw new HttpError(404, "This birthday has passed.");
});
