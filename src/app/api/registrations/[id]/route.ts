import { z } from "zod";
import { requireAdmin, requireUser } from "@/server/auth";
import { col, now } from "@/server/db";
import { emailConfigured, removalEmail, sendEmail } from "@/server/email";
import { deleteFiles } from "@/server/files";
import { HttpError, readBody, route } from "@/server/http";
import { adminPatch, hasRealEmail, ownerPatch, removeRegistration, withPrograms } from "@/server/programs";

async function find(id: string) {
  const registration = await (await col("program_registrations")).findOne({ _id: id });
  if (!registration) throw new HttpError(404, "Registration not found");
  return registration;
}

export const PATCH = route<{ id: string }>(async (request, { id }) => {
  const user = await requireUser();
  const registration = await find(id);
  const isOwner = registration.user_id === user.id;
  const isAdmin = user.role === "admin";
  if (!isOwner && !isAdmin) throw new HttpError(403, "You don't have permission to do this.");

  const raw = await readBody(request, z.record(z.string(), z.unknown()));
  const allowed = { ...ownerPatch.partial().shape, ...(isAdmin ? adminPatch.partial().shape : {}) };
  const parsed: Record<string, unknown> = z.object(allowed).parse(raw);
  const { notify, notice_seen, ...changes } = Object.fromEntries(Object.entries(parsed).filter(([key]) => key in raw));
  if (notify) {
    if ((changes.tag_status ?? registration.tag_status) !== "approved") throw new HttpError(400, "Approve the tag first.");
    Object.assign(changes, { tag_notified_at: now(), tag_notice_seen_at: null });
  }
  if (notice_seen) changes.tag_notice_seen_at = now();
  if (!Object.keys(changes).length) throw new HttpError(403, "You can't change this.");

  const updated = await (await col("program_registrations")).findOneAndUpdate({ _id: id }, { $set: changes }, { returnDocument: "after" });
  if (changes.photo_url && changes.photo_url !== registration.photo_url) await deleteFiles(registration.photo_url);
  return (await withPrograms([updated!]))[0];
});

/** ?notify=1 also emails the participant. The answer says whether that email went out. */
export const DELETE = route<{ id: string }>(async (request, { id }) => {
  await requireAdmin();
  const registration = await find(id);
  const [{ programs }] = await withPrograms([registration]);
  await removeRegistration(registration);
  let emailed = false;
  if (request.nextUrl.searchParams.has("notify") && emailConfigured() && hasRealEmail(registration.email)) {
    try {
      await sendEmail(registration.email, removalEmail(registration.name, programs?.title ?? "a YBFI program", registration.participant_code ?? "-"));
      emailed = true;
    } catch (error) {
      console.error("Removal email failed", error);
    }
  }
  return { emailed };
});
