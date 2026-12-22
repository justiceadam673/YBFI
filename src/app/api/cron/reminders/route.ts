import { nigeriaDay } from "@/lib/dates";
import { col } from "@/server/db";
import { emailConfigured, reminderEmail, sendEmail } from "@/server/email";
import { HttpError, route } from "@/server/http";
import { hasRealEmail } from "@/server/programs";

export const maxDuration = 300;

const DAYS_BEFORE = [7, 1];

/** Runs once a day (see vercel.json). Each person gets one email a week before and one the day before. */
export const GET = route(async (request) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) throw new HttpError(401, "Not allowed");
  if (!emailConfigured()) return { sent: 0, skipped: "Email is not set up" };

  const registrations = await col("program_registrations");
  let sent = 0;
  for (const days of DAYS_BEFORE) {
    const programs = await (await col("programs")).find({ is_active: true, start_date: nigeriaDay(days) }).toArray();
    for (const program of programs) {
      const people = await registrations.find({ program_id: program._id, reminders_sent: { $ne: days } }).toArray();
      for (const person of people) {
        if (!hasRealEmail(person.email)) continue;
        try {
          await sendEmail(person.email, reminderEmail(person.name, program as any));
          await registrations.updateOne({ _id: person._id }, { $addToSet: { reminders_sent: days } });
          sent += 1;
        } catch (error) {
          console.error(`Reminder for registration ${person._id} failed`, error);
        }
      }
    }
  }
  return { sent };
});
