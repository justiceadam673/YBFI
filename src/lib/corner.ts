import type { Tracker } from "@/lib/habits";
import type { ReadingPlan } from "@/lib/readingPlans";
import type { Wealth } from "@/lib/wealth";

/**
 * "super" sees and changes everything members record. "admin" is someone the
 * super admin chose: they see and change it too, but never see what members
 * wrote as a reason or a reading note, and can't change their own record.
 */
export type CornerRole = "super" | "admin";

/** Members read this before they sign. Keep it true to what src/server/corner.ts sends. */
export const WHO_CAN_SEE =
  "The super admin sees everything you write here and can correct it. Admins chosen to help in the Corner see and correct your habits, reading plans and money, but never see your reasons or notes. Other members see nothing.";

export interface CornerPerson {
  id: string;
  name: string;
  photo: string | null;
  /** Only the super admin gets this. */
  email: string | null;
}

/** One line in the list of members. */
export interface CornerMember extends CornerPerson {
  signed: boolean;
  full_days: number;
  /** How much of each of the last seven days was finished, from 0 to 1. Today is last. */
  week: number[];
  /** Yesterday was missed and they have not said why. */
  owes_reason: boolean;
  plans: { title: string; percent: number }[];
}

export interface CornerOverview {
  members: CornerMember[];
  /** The people the super admin chose. Only the super admin gets this list. */
  admins: CornerPerson[] | null;
}

export interface MemberRecord {
  person: CornerPerson;
  tracker: Tracker;
  plans: ReadingPlan[];
  wealth: Wealth;
  can_edit: boolean;
}
