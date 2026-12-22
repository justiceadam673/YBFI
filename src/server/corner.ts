import "server-only";
import { col, type Doc } from "@/server/db";
import { HttpError } from "@/server/http";
import { listPlans } from "@/server/readingPlans";
import { cornerMemberIds, getTracker, isInCorner } from "@/server/tracker";
import { getWealth } from "@/server/wealth";
import type { CornerOverview, CornerPerson, CornerRole, MemberRecord } from "@/lib/corner";
import { addDays } from "@/lib/dates";
import { dayShare, dayToAnswerFor, fullDays, isCommitted, type Tracker } from "@/lib/habits";
import { isActive, type ReadingPlan } from "@/lib/readingPlans";

const toPerson = (account: Doc, role: CornerRole): CornerPerson => ({
  id: account._id,
  name: account.display_name || "No name yet",
  photo: account.avatar_url ?? null,
  email: role === "super" ? account.email ?? null : null,
});

export const getOverview = async (role: CornerRole, today: string): Promise<CornerOverview> => {
  const users = await col("users");
  const [accounts, admins] = await Promise.all([
    cornerMemberIds().then((ids) => users.find({ _id: { $in: ids } }).toArray()),
    role === "super" ? users.find({ corner_admin: true }).sort({ display_name: 1 }).toArray() : null,
  ]);
  const members = await Promise.all(
    accounts.map(async (account) => {
      const [tracker, plans] = await Promise.all([getTracker(account._id), listPlans(account._id)]);
      return {
        ...toPerson(account, role),
        signed: isCommitted(tracker, today),
        full_days: fullDays(tracker, today),
        week: Array.from({ length: 7 }, (_, index) => dayShare(tracker, addDays(today, index - 6))),
        owes_reason: dayToAnswerFor(tracker, today) !== null,
        plans: plans.filter(isActive).map(({ title, position, total }) => ({ title, percent: Math.floor((position / total) * 100) })),
      };
    }),
  );
  return { members, admins: admins?.map((account) => toPerson(account, role)) ?? null };
};

/** Reasons and money are for the super admin only. */
const withoutReasons = (tracker: Tracker): Tracker => ({
  ...tracker,
  commitment: tracker.commitment && { ...tracker.commitment, why: "", goal_usd: 0 },
  days: Object.fromEntries(Object.entries(tracker.days).map(([day, record]) => [day, { ...record, review: null }])),
});
const withoutPlanReasons = ({ extend_reason: _, ...plan }: ReadingPlan): ReadingPlan => ({ ...plan, stop_reason: null });

export const getMemberRecord = async (role: CornerRole, id: string): Promise<MemberRecord> => {
  const account = (await isInCorner(id)) ? await (await col("users")).findOne({ _id: id }) : null;
  if (!account) throw new HttpError(404, "This member is not in Billionaire's Corner.");
  const [tracker, plans] = await Promise.all([getTracker(id), listPlans(id)]);
  const person = toPerson(account, role);
  return role === "super"
    ? { person, tracker, plans, wealth: await getWealth(id) }
    : { person, tracker: withoutReasons(tracker), plans: plans.map(withoutPlanReasons), wealth: null };
};
