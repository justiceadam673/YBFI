import { requireUser } from "@/server/auth";
import { col } from "@/server/db";
import { HttpError, route } from "@/server/http";

/** Counts each member once per request, however often they press the button. */
export const POST = route<{ id: string }>(async (_request, { id }) => {
  const user = await requireUser();
  const result = await (await col("prayer_requests")).updateOne({ _id: id }, { $addToSet: { prayed_by: user.id } });
  if (!result.matchedCount) throw new HttpError(404, "Prayer request not found");
});
