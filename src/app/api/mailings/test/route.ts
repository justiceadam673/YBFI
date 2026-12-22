import { z } from "zod";
import { MAX_BODY, MAX_SUBJECT } from "@/lib/outreach";
import { nameOf, requireAdmin } from "@/server/auth";
import { gmailConfigured, mailingEmail, openGmail } from "@/server/email";
import { HttpError, rateLimit, readBody, route } from "@/server/http";
import { recordTest } from "@/server/mailings";
import { fields } from "@/server/resources";

/** Sends the email to the admin who is writing it, and to nobody else. */
export const POST = route(async (request) => {
  const admin = await requireAdmin();
  const message = await readBody(request, z.object({ subject: fields.text(MAX_SUBJECT), body: fields.text(MAX_BODY.email) }));
  if (!admin.email) throw new HttpError(400, "Your account has no email address.");
  if (!gmailConfigured()) throw new HttpError(503, "Email is not set up yet.");
  await rateLimit("mailing-test", admin.id, 20, 3600);
  const gmail = openGmail();
  try {
    await gmail.send(admin.email, mailingEmail(message, nameOf(admin), null));
  } catch (error) {
    console.error("Test email failed", error);
    throw new HttpError(502, "Gmail did not accept the test email.");
  } finally {
    gmail.close();
  }
  await recordTest(admin.email);
  return { to: admin.email };
});
