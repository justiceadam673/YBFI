import "server-only";
import { after } from "next/server";
import { isAdmin, isSuperAdmin, superAdminFilter } from "./auth";
import { removeBirthdays } from "./birthdays";
import { removeMessagesOf } from "./cornerMessages";
import { col, type Doc } from "./db";
import { accountDeletedEmail, emailConfigured, sendEmail } from "./email";
import { deleteFiles } from "./files";
import { HttpError } from "./http";
import { removeRegistration } from "./programs";
import { CREW } from "@/lib/media";

/** Everything that belongs to one member and carries their `user_id`. Add a new collection here when it keeps members' records. */
const OWNED = [
  "daily_walk", "tracker_days", "reading_plans", "reading_notes", "money_entries", "manual_reports",
  "prayer_encouragements", "testimonies", "blog_comments", "book_reviews", "questions", "password_resets", "birthday_wishes",
];

/** Refuses when nobody could run the site afterwards. */
async function checkCanGo(account: Doc) {
  if (isSuperAdmin(account)) throw new HttpError(403, "The super admin's account can't be deleted.");
  if (!isAdmin(account)) return;
  const others = await (await col("users")).countDocuments({ _id: { $ne: account._id }, $or: [{ role: "admin" }, ...superAdminFilter()] }, { limit: 1 });
  if (!others) throw new HttpError(400, "This is the only admin. Make someone else an admin first.");
}

/**
 * Deletes an account with everything the person wrote and recorded. Gifts stay, because they are the
 * ministry's money record, and so do things an admin published for everyone.
 * The account itself goes last, so if a step fails it can be done again.
 */
export async function deleteAccount(account: Doc) {
  await checkCanGo(account);
  const id = account._id;

  for (const registration of await (await col("program_registrations")).find({ user_id: id }).toArray()) await removeRegistration(registration);

  const visions = await col("visions_dreams");
  const dreams = await visions.find({ user_id: id }).toArray();
  await deleteFiles(...dreams.flatMap((dream) => [dream.background_image_url, dream.audio_url]));
  await visions.deleteMany({ user_id: id });

  const prayers = await col("prayer_requests");
  const asked = await prayers.find({ user_id: id }, { projection: { _id: 1 } }).toArray();
  await (await col("prayer_encouragements")).deleteMany({ prayer_id: { $in: asked.map((prayer) => prayer._id) } });
  await prayers.deleteMany({ user_id: id });

  for (const name of OWNED) await (await col(name)).deleteMany({ user_id: id });
  await (await col("trackers")).deleteOne({ _id: id });
  await removeMessagesOf(id);
  await removeBirthdays(id);

  await prayers.updateMany({ prayed_by: id }, { $pull: { prayed_by: id } } as object);
  await (await col("testimonies")).updateMany({ amen_by: id }, { $pull: { amen_by: id } } as object);
  await (await col("donations")).updateMany({ user_id: id }, { $set: { user_id: null } });
  await (await col("media_tasks")).updateMany({ assignee_id: id }, { $set: { assignee_id: null } });
  const services = await col("media_services");
  for (const job of CREW) await services.updateMany({ [`crew_${job.key}`]: id }, { $set: { [`crew_${job.key}`]: null } });
  if (account.email) await (await col("mailing_people")).deleteMany({ to: account.email, status: "waiting" });

  await deleteFiles(account.avatar_url);
  await (await col("users")).deleteOne({ _id: id });
  await (await col("sessions")).deleteMany({ user_id: id });

  if (account.email && emailConfigured()) {
    after(() => sendEmail(account.email, accountDeletedEmail(account.display_name || "friend")).catch((error) => console.error("Telling someone their account was deleted failed", error)));
  }
}
