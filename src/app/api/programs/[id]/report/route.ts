import { requireAdmin } from "@/server/auth";
import { col } from "@/server/db";
import { registrationReportEmail, sendEmail } from "@/server/email";
import { HttpError, rateLimit, route } from "@/server/http";

/** Emails the registration list to the admin who asked for it. */
export const POST = route<{ id: string }>(async (_request, { id }) => {
  const admin = await requireAdmin();
  await rateLimit("report", admin.id, 20, 3600);
  if (!admin.email) throw new HttpError(400, "Your account has no email address.");
  const program = await (await col("programs")).findOne({ _id: id });
  if (!program) throw new HttpError(404, "Program not found");
  const rows = await (await col("program_registrations")).find({ program_id: id }).sort({ created_at: 1 }).toArray();
  try {
    await sendEmail(admin.email, registrationReportEmail(program.title, rows));
  } catch (error: any) {
    throw new HttpError(502, error.message);
  }
  return { sent_to: admin.email };
});
