import { requireAdmin } from "@/server/auth";
import { col, toPublic } from "@/server/db";
import { route } from "@/server/http";
import { findMailing } from "@/server/mailings";

export const GET = route<{ id: string }>(async (_request, { id }) => {
  await requireAdmin();
  await findMailing(id);
  const people = await (await col("mailing_people")).find({ mailing_id: id }).toArray();
  return people.map((person) => toPublic(person, ["mailing_id", "channel", "claimed_at", "unsure"]));
});
