import type { ChallengeProgress } from "@/lib/challenges";
import type { StreakBefore, Tracker } from "@/lib/habits";
import type { MemberReport } from "@/lib/manual";
import type { ReadingPlan } from "@/lib/readingPlans";
import type { Season } from "@/lib/seasons";
import type { Wealth } from "@/lib/wealth";

/**
 * "super" sees and changes everything members record. "admin" is someone the
 * super admin chose: they see and change it too, but never see what members
 * wrote as a reason or a reading note, and can't change their own record.
 */
export type CornerRole = "super" | "admin";

/** Where someone stands who is not a leader of the Corner. Nothing is stored until they ask. */
export type CornerAccess = "asked" | "approved" | "declined";

/** The one place where members read who sees their records, before they sign. Never remove it, or write that the records are private. */
export const WHO_CAN_SEE = "Your YBFI leaders walk with you. They can see your records here and help correct them.";

export interface CornerPerson {
  id: string;
  name: string;
  photo: string | null;
  /** Only the super admin gets this. */
  email: string | null;
}

/** Someone who wants to join and waits for an answer. */
export interface CornerRequest extends CornerPerson {
  note: string | null;
  asked_at: string;
}

/** What the Corner's leaders can do to a streak at any time. */
export type StreakChange = "restore" | "reset";

/** A streak that was reset and can be given back. */
export interface LostStreak extends Pick<StreakBefore, "streak"> {
  /** The missed day that took it, or null when a leader reset it. */
  day: string | null;
  /** Only the super admin gets this. */
  reason: string | null;
}

/** One line in the list of members. */
export interface CornerMember extends CornerPerson {
  signed: boolean;
  full_days: number;
  /** How much of each of the last seven days was finished, from 0 to 1. Today is last. */
  week: number[];
  /** Yesterday was missed and they have not said why. */
  owes_reason: boolean;
  /** Null when there is nothing to give back, or when the reader may not change this record. */
  lost: LostStreak | null;
  plans: { title: string; percent: number }[];
}

export interface CornerOverview {
  requests: CornerRequest[];
  members: CornerMember[];
  seasons: Season[];
  challenges: ChallengeProgress[];
  /** The people the super admin chose. Only the super admin gets this list. */
  admins: CornerPerson[] | null;
}

export interface MemberRecord {
  person: CornerPerson;
  tracker: Tracker;
  plans: ReadingPlan[];
  wealth: Wealth;
  /** What they wrote on the chapters of the learning manual. Every leader of the Corner reads these. */
  reports: MemberReport[];
  can_edit: boolean;
  /** False for the leaders of the Corner, who are in it because of their role. */
  can_remove: boolean;
}
