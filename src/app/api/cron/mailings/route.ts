import { gmailConfigured } from "@/server/email";
import { HttpError, route } from "@/server/http";
import { sendWaiting } from "@/server/mailings";

export const maxDuration = 300;

/** Runs a few times a day (see vercel.json) and sends emails that went over the day's allowance or were left when a page was closed. */
export const GET = route(async (request) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) throw new HttpError(401, "Not allowed");
  if (!gmailConfigured()) return { sent: 0, skipped: "Email is not set up" };
  return sendWaiting(null, 240_000);
});
