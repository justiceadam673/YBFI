import "server-only";
import type { Doc } from "./db";
import { alertEmail, answerEmail, emailConfigured, sendEmail } from "./email";
import { formatDay } from "@/lib/dates";
import { rateLimit } from "./http";
import { hasRealEmail } from "./programs";

/** Gmail allows 500 emails a day for everything the site sends, so a flood of forms must not use them up. */
const ALERTS_A_DAY = 40;

const teamAddress = () => process.env.SUPER_ADMIN_EMAIL?.trim() || process.env.GMAIL_USER?.trim() || null;

const naira = (amount: number) => `NGN ${amount.toLocaleString("en-NG")}`;

const describe: Record<string, (doc: Doc) => Parameters<typeof alertEmail>[0]> = {
  contact_submissions: (doc) => ({ title: `Message from ${doc.name}`, lines: [doc.email, doc.message], path: "/admin-inbox" }),
  questions: (doc) => ({ title: `Question from ${doc.name}`, lines: [doc.email, doc.question], path: "/admin-qa" }),
  corner_requests: (doc) => ({
    title: `${doc.name} asks to join Billionaire's Corner`,
    lines: [doc.note ?? "", "They can't open it until you approve them."],
    path: "/billionaires-corner/members",
  }),
  // Reasons are for the super admin only, so the email never quotes them.
  corner_reasons: (doc) => ({
    title: `${doc.name} missed ${formatDay(doc.day)} and wrote why`,
    lines: ["Their streak is back to zero and their day is open. You can read the reason on their page."],
    path: `/billionaires-corner/members/${doc._id}`,
  }),
  donations: (doc) => ({
    title: `${doc.donor_name} says they sent ${naira(doc.amount)}`,
    lines: [doc.donor_phone, doc.donor_email, "Check that it reached the bank account, then confirm it."],
    path: "/admin-inbox?show=gifts",
  }),
};

/** Emails the ministry when someone writes, asks or gives, because nobody watches the admin pages all day. */
export async function alertTeam(resource: string, doc: Doc) {
  const to = teamAddress();
  if (!Object.hasOwn(describe, resource) || !to || !emailConfigured()) return;
  try {
    await rateLimit("team-alerts", "all", ALERTS_A_DAY, 86_400);
  } catch {
    return;
  }
  await sendEmail(to, alertEmail(describe[resource](doc)));
}

/** Emails the person who asked when their question gets its first answer. */
export async function tellAsker(question: Doc) {
  if (!emailConfigured() || !hasRealEmail(question.email)) return;
  await sendEmail(question.email, answerEmail(question.name, question.question, question.answer));
}
