import { requireAdmin } from "@/server/auth";
import { col, now } from "@/server/db";
import { sendEmail, tagEmail } from "@/server/email";
import { HttpError, rateLimit, route } from "@/server/http";
import { hasRealEmail } from "@/server/programs";

export const POST = route<{ id: string }>(async (_request, { id }) => {
  const admin = await requireAdmin();
  await rateLimit("tag-email", admin.id, 300, 3600);
  const registrations = await col("program_registrations");
  const registration = await registrations.findOne({ _id: id });
  if (!registration) throw new HttpError(404, "Registration not found");
  if (!hasRealEmail(registration.email)) throw new HttpError(400, "This participant has no real email address. Add one with Edit details first.");
  const program = (await (await col("programs")).findOne({ _id: registration.program_id })) ?? { title: "YBFI Program" };
  try {
    await sendEmail(registration.email, tagEmail(registration, program));
  } catch (error: any) {
    throw new HttpError(502, error.message);
  }
  const tag_sent_at = now();
  await registrations.updateOne({ _id: id }, { $set: { tag_sent_at } });
  return { tag_sent_at };
});
