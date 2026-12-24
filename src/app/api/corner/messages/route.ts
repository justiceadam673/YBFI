import { after } from "next/server";
import { z } from "zod";
import { nameOf, requireCornerAdmin, requireCornerMember } from "@/server/auth";
import { listMessages, sendMessage } from "@/server/cornerMessages";
import { cornerMessageEmail, emailConfigured, sendEmail } from "@/server/email";
import { rateLimit, readBody, route } from "@/server/http";
import { fields } from "@/server/resources";
import { MESSAGE_LIMIT } from "@/lib/cornerMessages";

/** Gmail allows 500 emails a day for everything the site sends. */
const EMAILS_A_DAY = 60;

export const GET = route(async () => listMessages(await requireCornerMember()));

/** Sends a message to one billionaire, or to all of them when `to` is null. */
export const POST = route(async (request) => {
  const sender = await requireCornerAdmin();
  const { to, body } = await readBody(request, z.object({ to: z.string().min(1).nullable(), body: fields.text(MESSAGE_LIMIT) }));
  const people = await sendMessage(sender, to, body);
  // A message to everyone waits in the Corner, which they open every day. Emailing all of them would use up the day's emails.
  const email = to && people[0].email;
  if (email && emailConfigured()) {
    after(async () => {
      try {
        await rateLimit("corner-message-emails", "all", EMAILS_A_DAY, 86_400);
        await sendEmail(email, cornerMessageEmail(people[0].display_name || "friend", nameOf(sender), body));
      } catch (error) {
        console.error("Emailing a message from the Corner failed", error);
      }
    });
  }
  return { people: people.length };
});
