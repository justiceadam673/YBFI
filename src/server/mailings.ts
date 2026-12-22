import "server-only";
import { z } from "zod";
import { toAddress, withoutRepeats, type Channel } from "@/lib/contacts";
import { MAX_BODY, MAX_PEOPLE, MAX_SUBJECT, type Allowance } from "@/lib/outreach";
import { nameOf, type CurrentUser } from "./auth";
import { col, newId, now, toPublic, type Doc } from "./db";
import { gmailConfigured, mailingEmail, openGmail } from "./email";
import { HttpError } from "./http";
import { fields } from "./resources";

/**
 * A personal Gmail account may send 500 emails a day (https://support.google.com/mail/answer/22839).
 * The rest is kept for password links, tags, reminders and the owner's own mail.
 */
const DAILY_LIMIT = 400;
const DAY = 86_400_000;
/** After this long, an email that was being sent when the server stopped is no longer coming. */
const STUCK = 10 * 60_000;

export const mailingInput = z.object({
  channel: z.enum(["email", "whatsapp"]),
  subject: fields.optional(MAX_SUBJECT),
  body: fields.text(MAX_BODY.email),
  audience: fields.text(300),
  people: z.array(z.object({ name: fields.optional(100), to: z.string().max(200) })).min(1, "Choose at least one person").max(MAX_PEOPLE, `Please send to at most ${MAX_PEOPLE} people at a time`),
}).superRefine((mailing, context) => {
  if (mailing.channel === "email" && !mailing.subject) context.addIssue({ code: "custom", message: "Please write a subject." });
  if (mailing.body.length > MAX_BODY[mailing.channel]) context.addIssue({ code: "custom", message: "This message is too long." });
});

export const optOutId = (channel: Channel, to: string) => `${channel}:${to}`;

export async function optOut(channel: Channel, to: string) {
  await (await col("opt_outs")).updateOne({ _id: optOutId(channel, to) }, { $setOnInsert: { channel, to, created_at: now() } }, { upsert: true });
  await (await col("mailing_people")).updateMany({ channel, to, status: "waiting" }, { $set: { status: "opted_out" } });
}

export async function createMailing(admin: CurrentUser, input: z.output<typeof mailingInput>) {
  const { channel } = input;
  if (channel === "email" && !gmailConfigured()) throw new HttpError(503, "Email is not set up yet.");
  const people = withoutRepeats(input.people.flatMap((person) => {
    const to = toAddress(channel, channel === "whatsapp" ? `+${person.to.replace(/\D/g, "")}` : person.to);
    return to ? [{ name: person.name, to }] : [];
  }));
  if (!people.length) throw new HttpError(400, "None of these addresses can be used.");
  const ids = people.map((person) => optOutId(channel, person.to));
  const out = new Set((await (await col("opt_outs")).find({ _id: { $in: ids } }).toArray()).map((doc) => doc.to));
  const mailing: Doc = {
    _id: newId(), channel, subject: channel === "email" ? input.subject : null, body: input.body, audience: input.audience,
    created_by: nameOf(admin), created_at: now(),
  };
  const mailings = await col("mailings");
  const list = await col("mailing_people");
  await mailings.insertOne(mailing);
  try {
    await list.insertMany(people.map((person) => ({
      _id: newId(), mailing_id: mailing._id, channel, ...person, status: out.has(person.to) ? "opted_out" : "waiting", error: null,
    })));
  } catch (error) {
    await mailings.deleteOne({ _id: mailing._id });
    await list.deleteMany({ mailing_id: mailing._id });
    throw error;
  }
  return (await withCounts([mailing]))[0];
}

export async function withCounts(mailings: Doc[]) {
  const people = await col("mailing_people");
  await people.updateMany(
    { channel: "email", status: "sending", claimed_at: { $lt: new Date(Date.now() - STUCK) } },
    { $set: { status: "failed", unsure: true, error: "Sending was interrupted, so this email may or may not have arrived." } },
  );
  const groups = await people.aggregate<{ _id: { mailing: string; status: string }; count: number }>([
    { $match: { mailing_id: { $in: mailings.map((mailing) => mailing._id) } } },
    { $group: { _id: { mailing: "$mailing_id", status: "$status" }, count: { $sum: 1 } } },
  ]).toArray();
  return mailings.map((mailing) => ({
    ...toPublic(mailing),
    counts: Object.fromEntries(groups.filter((group) => group._id.mailing === mailing._id).map((group) => [group._id.status, group.count])),
  }));
}

export async function findMailing(id: string) {
  const mailing = await (await col("mailings")).findOne({ _id: id });
  if (!mailing) throw new HttpError(404, "Message not found");
  return mailing;
}

/** Tests count towards the day too, so they are recorded in the same way. */
export async function recordTest(to: string) {
  const id = newId();
  await (await col("mailing_people")).insertOne({ _id: id, mailing_id: `test:${id}`, channel: "email", to, name: null, status: "sent", error: null, claimed_at: new Date() });
}

export async function allowance(): Promise<Allowance> {
  const used = await (await col("mailing_people")).countDocuments({ channel: "email", claimed_at: { $gt: new Date(Date.now() - DAY) } });
  const pause = await (await col("mail_state")).findOne({ _id: "gmail" });
  const paused = pause && pause.paused_until > new Date() ? (pause.paused_until as Date).toISOString() : null;
  return { configured: gmailConfigured(), limit: DAILY_LIMIT, left: paused ? 0 : Math.max(0, DAILY_LIMIT - used), paused_until: paused };
}

const pauseGmail = async (hours: number) =>
  (await col("mail_state")).updateOne({ _id: "gmail" }, { $set: { paused_until: new Date(Date.now() + hours * 3_600_000) } }, { upsert: true });

/** What went wrong with one email: a bad address, Gmail's own limit, or Gmail being out of reach. */
function kindOf(error: any): "address" | "limit" | "service" {
  const reply = String(error?.response ?? "");
  if (/5\.4\.5|4\.7\.28|limit exceeded|too many/i.test(reply)) return "limit";
  if (error?.code === "EENVELOPE") return "address";
  if (error?.code === "EAUTH" || !(error?.responseCode >= 500)) return "service";
  // 5.7.x is about our account or the content, so every other email would fail too.
  return /\b5\.7\.\d+/.test(reply) ? "service" : "address";
}

/**
 * Sends waiting emails one by one until the time, the day's allowance or the list runs out.
 * Each person is claimed first, so two servers working at once never write to someone twice.
 */
export async function sendWaiting(mailingId: string | null, milliseconds: number) {
  const end = Date.now() + milliseconds;
  const people = await col("mailing_people");
  const optOuts = await col("opt_outs");
  const mailings = new Map<string, Doc | null>();
  let left = (await allowance()).left;
  let sent = 0;
  if (left <= 0) return { sent };
  const gmail = openGmail();
  try {
    while (left > 0 && Date.now() < end) {
      const person = await people.findOneAndUpdate(
        { channel: "email", status: "waiting", ...(mailingId ? { mailing_id: mailingId } : {}) },
        { $set: { status: "sending", claimed_at: new Date(), error: null } },
        { returnDocument: "after" },
      );
      if (!person) break;
      const settle = (status: string, error: string | null = null) => people.updateOne({ _id: person._id }, { $set: { status, error } });
      const putBack = () => people.updateOne({ _id: person._id }, { $set: { status: "waiting" }, $unset: { claimed_at: "" } });

      if (!mailings.has(person.mailing_id)) mailings.set(person.mailing_id, await (await col("mailings")).findOne({ _id: person.mailing_id }));
      const mailing = mailings.get(person.mailing_id);
      if (!mailing || (await optOuts.findOne({ _id: optOutId("email", person.to) }))) {
        await people.updateOne({ _id: person._id }, { $set: { status: mailing ? "opted_out" : "stopped" }, $unset: { claimed_at: "" } });
        continue;
      }
      try {
        await gmail.send(person.to, mailingEmail(mailing as any, person.name, person._id));
      } catch (error: any) {
        const kind = kindOf(error);
        console.error(`Email ${person._id} was not sent (${kind})`, error?.code, error?.responseCode, error?.response);
        if (kind === "address") {
          await settle("failed", "Gmail could not deliver to this address.");
          left -= 1;
          continue;
        }
        await putBack();
        if (kind === "service") throw new HttpError(502, "Gmail is not accepting our emails right now. Nobody was missed: the rest are still waiting.");
        await pauseGmail(6);
        break;
      }
      await settle("sent");
      left -= 1;
      sent += 1;
    }
  } finally {
    gmail.close();
  }
  return { sent };
}
