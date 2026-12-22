import { z } from "zod";
import { requireAdmin } from "@/server/auth";
import { col } from "@/server/db";
import { readBody, route } from "@/server/http";
import { findMailing, withCounts } from "@/server/mailings";

/** Stops what is still waiting, or puts the failed ones back in line. */
export const PATCH = route<{ id: string }>(async (request, { id }) => {
  await requireAdmin();
  const { action } = await readBody(request, z.object({ action: z.enum(["stop", "retry"]) }));
  const mailing = await findMailing(id);
  const people = await col("mailing_people");
  if (action === "stop") await people.updateMany({ mailing_id: id, status: "waiting" }, { $set: { status: "stopped" } });
  // Someone who may already have the email is left out, so nobody gets it twice.
  else await people.updateMany({ mailing_id: id, status: "failed", unsure: { $ne: true } }, { $set: { status: "waiting", error: null } });
  return (await withCounts([mailing]))[0];
});
