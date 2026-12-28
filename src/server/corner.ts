import "server-only";
import { cornerRole, inCorner, isSuperAdmin, superAdminFilter, type CurrentUser } from "@/server/auth";
import { col, now, type Doc } from "@/server/db";
import { listChallenges } from "@/server/challenges";
import { HttpError } from "@/server/http";
import { listReports } from "@/server/manual";
import { listPlans } from "@/server/readingPlans";
import { listSeasons } from "@/server/seasons";
import { changeStreak, getTracker } from "@/server/tracker";
import { getWealth } from "@/server/wealth";
import { roundOn, type ChallengeProgress } from "@/lib/challenges";
import type { CornerOverview, CornerPerson, CornerRole, LostStreak, MemberRecord, StreakChange } from "@/lib/corner";
import { addDays } from "@/lib/dates";
import { dayShare, dayToAnswerFor, fullDays, isCommitted, streakBefore, type Tracker } from "@/lib/habits";
import { habitSpans, studyPattern, type ReportLine } from "@/lib/patterns";
import { isActive, type ReadingPlan } from "@/lib/readingPlans";

const toPerson = (account: Doc, role: CornerRole): CornerPerson => ({
  id: account._id,
  name: account.display_name || "No name yet",
  photo: account.avatar_url ?? null,
  email: role === "super" ? account.email ?? null : null,
});

const findLost = (tracker: Tracker, role: CornerRole, today: string): LostStreak | null => {
  const before = streakBefore(tracker, today);
  if (!before) return null;
  const day = before.days[0] ?? null;
  return { streak: before.streak, day, reason: day && role === "super" ? tracker.days[day].review : null };
};

const cornerAccounts = async () =>
  (await (await col("users")).find({ $or: [{ corner_access: "approved" }, { corner_admin: true }, ...superAdminFilter()] }).toArray()).filter(inCorner);

export const listCornerIds = async () => (await cornerAccounts()).map((account) => account._id);

/** Strict rules need someone else to bend them, so an admin can't correct their own record. */
const canEdit = (reader: CurrentUser, account: Doc) => reader.corner_role === "super" || (account._id !== reader.id && !isSuperAdmin(account));

/** Restores or resets the streak of everyone whose record the reader may change. Answers how many changed. */
export const changeStreaks = async (reader: CurrentUser, today: string, change: StreakChange) => {
  const accounts = (await cornerAccounts()).filter((account) => canEdit(reader, account));
  return (await Promise.all(accounts.map((account) => changeStreak(account._id, today, change)))).filter(Boolean).length;
};

export const getOverview = async (reader: CurrentUser, today: string): Promise<CornerOverview> => {
  const role: CornerRole = reader.corner_role === "super" ? "super" : "admin";
  const users = await col("users");
  const [accounts, asked, admins, seasons, challenges] = await Promise.all([
    cornerAccounts(),
    users.find({ corner_access: "asked" }).sort({ corner_asked_at: 1 }).toArray(),
    role === "super" ? users.find({ corner_admin: true }).sort({ display_name: 1 }).toArray() : null,
    listSeasons(),
    listChallenges(),
  ]);
  const following: ReadingPlan[] = [];
  const members = await Promise.all(
    accounts.map(async (account) => {
      const [tracker, plans] = await Promise.all([getTracker(account._id), listPlans(account._id)]);
      following.push(...plans.filter((plan) => plan.challenge_id && !plan.stopped_at));
      return {
        ...toPerson(account, role),
        signed: isCommitted(tracker, today),
        full_days: fullDays(tracker, today),
        week: Array.from({ length: 7 }, (_, index) => dayShare(tracker, addDays(today, index - 6))),
        owes_reason: dayToAnswerFor(tracker, today) !== null,
        lost: canEdit(reader, account) ? findLost(tracker, role, today) : null,
        plans: plans.filter(isActive).map(({ title, position, total }) => ({ title, percent: Math.floor((position / total) * 100) })),
      };
    }),
  );
  const requests = asked
    .filter((account) => !inCorner(account))
    .map((account) => ({ ...toPerson(account, role), note: account.corner_note ?? null, asked_at: account.corner_asked_at }));
  const progress = challenges.map((challenge): ChallengeProgress => {
    const part = roundOn(challenge, today);
    // Those who joined late have later dates, but nobody is still in an earlier month.
    const plans = following.filter((plan) => plan.challenge_id === challenge.id && (!challenge.monthly || plan.start_day === part?.start_day));
    return {
      ...challenge,
      people: plans.length,
      finished: plans.filter((plan) => plan.position >= plan.total).length,
      share: plans.reduce((sum, plan) => sum + plan.position / plan.total, 0) / (plans.length || 1),
    };
  });
  return { requests, members, seasons, challenges: progress, admins: admins?.map((account) => toPerson(account, role)) ?? null };
};

/** What everyone did from one day to another, and what each of them struggles with. It holds no reasons or notes. */
export const getReport = async (from: string, to: string, today: string): Promise<ReportLine[]> =>
  Promise.all(
    (await cornerAccounts()).map(async (account) => {
      const tracker = await getTracker(account._id);
      const { suggestions, habits } = studyPattern(tracker, today);
      const struggling = new Set(habits.filter(({ struggle }) => struggle).map(({ habit }) => habit.key));
      const { id, name, photo } = toPerson(account, "admin");
      return {
        id, name, photo,
        signed: isCommitted(tracker, today),
        full_days: fullDays(tracker, today),
        spans: habitSpans(tracker, from, to, today),
        struggles: suggestions.filter(({ key }) => struggling.has(key)).map((item) => item.name),
      };
    }),
  );

/** What members write as a reason is for the super admin only. */
const withoutReasons = (tracker: Tracker): Tracker => ({
  ...tracker,
  commitment: tracker.commitment && { ...tracker.commitment, why: "" },
  days: Object.fromEntries(Object.entries(tracker.days).map(([day, record]) => [day, { ...record, review: null }])),
});
const withoutPlanReasons = ({ extend_reason: _, ...plan }: ReadingPlan): ReadingPlan => ({ ...plan, stop_reason: null });

export const getMemberRecord = async (reader: CurrentUser, id: string): Promise<MemberRecord> => {
  const account = await (await col("users")).findOne({ _id: id });
  if (!account || !inCorner(account)) throw new HttpError(404, "This billionaire is not in Billionaire's Corner.");
  const [tracker, plans, wealth, reports] = await Promise.all([getTracker(id), listPlans(id), getWealth(id), listReports(id)]);
  const isSuper = reader.corner_role === "super";
  return {
    person: toPerson(account, isSuper ? "super" : "admin"),
    tracker: isSuper ? tracker : withoutReasons(tracker),
    plans: isSuper ? plans : plans.map(withoutPlanReasons),
    wealth,
    reports,
    can_edit: canEdit(reader, account),
    can_remove: cornerRole(account) === null,
  };
};

/** Puts someone on the waiting list. Asking twice keeps their place. */
export const askToJoin = async (user: CurrentUser, note: string | null) => {
  if (user.in_corner) throw new HttpError(409, "You are already in Billionaire's Corner.");
  const result = await (await col("users")).updateOne(
    { _id: user.id, corner_access: { $nin: ["asked", "approved"] } },
    { $set: { corner_access: "asked", corner_asked_at: now(), corner_note: note } },
  );
  return result.modifiedCount > 0;
};

/** Lets someone in, says no, or takes them out again. What they recorded stays. Answers with the account when that changed anything. */
export const decideAccess = async (id: string, approved: boolean) => {
  const users = await col("users");
  const account = await users.findOne({ _id: id });
  if (!account) throw new HttpError(404, "Member not found");
  if (cornerRole(account)) throw new HttpError(400, "A leader of the Corner is always in it.");
  const status = approved ? "approved" : "declined";
  const result = await users.updateOne({ _id: id, corner_access: { $ne: status } }, { $set: { corner_access: status, updated_at: now() }, $unset: { corner_note: "", corner_asked_at: "" } });
  return result.modifiedCount ? account : null;
};
