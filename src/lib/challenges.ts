import { addDays } from "@/lib/dates";
import { finishDay, type BibleScope } from "@/lib/readingPlans";

export const CHALLENGE_LIMITS = { months: 36, running: 5 } as const;

/** Bible reading the leaders set for everyone in the Corner. Each billionaire gets their own plan for it. */
export interface Challenge {
  id: string;
  title: string;
  scope: Exclude<BibleScope, "custom">;
  start_day: string;
  months: number;
  /** Read all of it again every month, instead of once over all the months. */
  monthly: boolean;
}

export interface ChallengeProgress extends Challenge {
  /** How many billionaires follow it now, and how far they are on average, from 0 to 1. */
  people: number;
  finished: number;
  share: number;
}

export const lastDay = ({ start_day, months }: Pick<Challenge, "start_day" | "months">) => finishDay(start_day, months, "months");

/** The part of a challenge a day is in: a month of a monthly one, or all of it. Before it starts this is the first part, after it ends null. */
export const roundOn = (challenge: Pick<Challenge, "start_day" | "months" | "monthly">, day: string) => {
  const { start_day, months, monthly } = challenge;
  if (day > lastDay(challenge)) return null;
  if (!monthly) return { round: 0, start_day, end_day: lastDay(challenge) };
  let round = 0;
  while (day > finishDay(start_day, round + 1, "months")) round += 1;
  return { round, start_day: round ? addDays(finishDay(start_day, round, "months"), 1) : start_day, end_day: finishDay(start_day, round + 1, "months") };
};
