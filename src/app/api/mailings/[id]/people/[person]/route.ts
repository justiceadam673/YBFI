import { z } from "zod";
import { requireAdmin } from "@/server/auth";
import { col } from "@/server/db";
import { HttpError, readBody, route } from "@/server/http";
import { optOut } from "@/server/mailings";

/** Ticks off one WhatsApp message. Emails are ticked off by the server itself. */
export const PATCH = route<{ id: string; person: string }>(async (request, { id, person }) => {
  await requireAdmin();
  const { status } = await readBody(request, z.object({ status: z.enum(["waiting", "sent", "failed", "opted_out"]) }));
  const people = await col("mailing_people");
  const found = await people.findOne({ _id: person, mailing_id: id, channel: "whatsapp" });
  if (!found) throw new HttpError(404, "Person not found");
  if (status === "opted_out") await optOut("whatsapp", found.to);
  await people.updateOne({ _id: person }, { $set: { status, error: status === "failed" ? "Not on WhatsApp" : null } });
});
