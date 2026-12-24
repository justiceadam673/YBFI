import { after } from "next/server";
import { z } from "zod";
import { requireCornerAdmin } from "@/server/auth";
import { isCurrentDay } from "@/server/community";
import { getMemberRecord } from "@/server/corner";
import { habitKey, habits, moneyInput, planInput, readAt } from "@/server/cornerInput";
import { dayOpenEmail, emailConfigured, sendEmail } from "@/server/email";
import { HttpError, readBody, route } from "@/server/http";
import { addPlan, correctPlan, deletePlan } from "@/server/readingPlans";
import { fields } from "@/server/resources";
import { clearCommitment, correctCommitment, correctDay, correctHabits, decideDay } from "@/server/tracker";
import { addEntry, correctEntry, removeEntry } from "@/server/wealth";
import { isDay } from "@/lib/dates";
import { DECISIONS, HABIT_LIMITS } from "@/lib/habits";

const today = z.string().refine(isCurrentDay, "This is not today. Check the date on your device.");
const id = z.string();

const input = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("day"),
    day: z.string().refine((day) => isDay(day) && Date.parse(day) < Date.now() + 14 * 3_600_000, "Please choose today or an earlier day"),
    counts: z.record(habitKey, z.number().int().min(0).max(HABIT_LIMITS.count)),
    /** Left out by admins who can't see it. */
    review: z.string().trim().max(1000).optional(),
  }),
  z.object({ action: z.literal("decide"), day: z.string().refine(isDay), today, verdict: z.enum(DECISIONS) }),
  z.object({ action: z.literal("habits"), today, habits }),
  z.object({
    action: z.literal("commitment"),
    name: fields.text(200),
    why: fields.text(1000).optional(),
    goal_usd: z.number("Please enter a goal in dollars").min(1).max(1_000_000_000_000),
  }),
  z.object({ action: z.literal("sign-again") }),
  z.object({ action: z.literal("add-plan"), plan: planInput }),
  z.object({
    action: z.literal("plan"),
    id,
    today,
    title: fields.text(200),
    total: z.number("Please enter the number of pages").int().min(1).max(5000),
    position: z.number("Please enter how far they have read").int().min(0),
    end_day: z.string().refine(isDay, "Please choose a date"),
    read_at: readAt.nullable(),
    stopped: z.boolean(),
  }),
  z.object({ action: z.literal("delete-plan"), id }),
  z.object({ action: z.literal("add-money"), entry: moneyInput }),
  z.object({ action: z.literal("money"), id, entry: moneyInput }),
  z.object({ action: z.literal("delete-money"), id }),
]);

const change = (member: string, body: z.output<typeof input>): Promise<unknown> => {
  switch (body.action) {
    case "day": return correctDay(member, body.day, body.counts, body.review);
    case "decide": return decideDay(member, body.day, body.today, body.verdict);
    case "habits": return correctHabits(member, body.today, body.habits);
    case "commitment": return correctCommitment(member, body);
    case "sign-again": return clearCommitment(member);
    case "add-plan": return addPlan(member, body.plan);
    case "plan": return correctPlan(member, body.id, body.today, body);
    case "delete-plan": return deletePlan(member, body.id);
    case "add-money": return addEntry(member, body.entry);
    case "money": return correctEntry(member, body.id, body.entry);
    case "delete-money": return removeEntry(member, body.id);
  }
};

export const GET = route<{ id: string }>(async (_request, { id: member }) => getMemberRecord(await requireCornerAdmin(), member));

/** Changes one thing and answers with the member's whole record. */
export const PATCH = route<{ id: string }>(async (request, { id: member }) => {
  const user = await requireCornerAdmin();
  const body = await readBody(request, input);
  // Also refuses anyone who is not in the Corner.
  const { can_edit } = await getMemberRecord(user, member);
  if (!can_edit) throw new HttpError(403, "Only the super admin can correct this record.");
  const reason = body.action === "day" ? body.review : body.action === "commitment" ? body.why : undefined;
  if ((reason !== undefined || body.action === "decide") && user.corner_role !== "super") throw new HttpError(403, "Only the super admin can read a billionaire's reasons and decide on them.");
  const result = await change(member, body);
  const record = await getMemberRecord(user, member);
  if (body.action === "decide" && (result as Awaited<ReturnType<typeof decideDay>>).opened && record.person.email && emailConfigured()) {
    const { email, name } = record.person;
    after(() => sendEmail(email!, dayOpenEmail(name, body.verdict)).catch((error) => console.error("Telling a member their day is open failed", error)));
  }
  return record;
});
