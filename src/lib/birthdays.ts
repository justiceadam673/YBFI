import { addDays, daysBetween } from "@/lib/dates";
import { daysIn } from "@/lib/details";

/** How long everyone sees a birthday, so that people who sign in a few days later can still celebrate it. */
export const FAMILY_DAYS = 7;
/** The person themselves keeps their wishes on the home page for longer. */
export const OWN_DAYS = 30;

export const WISH_LIMIT = 500;

/** Numbers 6:24-26 in the King James Version, the prayer members say over the person. */
export const BIRTHDAY_BLESSING = {
  lines: [
    "The LORD bless thee, and keep thee:",
    "The LORD make his face shine upon thee, and be gracious unto thee:",
    "The LORD lift up his countenance upon thee, and give thee peace.",
  ],
  reference: "Numbers 6:24-26 (KJV)",
};

export interface Wish {
  id: string;
  name: string;
  photo: string | null;
  text: string;
  created_at: string;
  can_remove: boolean;
}

/** A birthday as the browser receives it. It never carries anything else from the member's details. */
export interface Birthday {
  id: string;
  name: string;
  photo: string | null;
  /** The day it falls on this year, as yyyy-MM-dd. */
  day: string;
  /** 0 on the day itself. */
  days_ago: number;
  is_mine: boolean;
  /** The reader has already been shown the celebration. */
  seen: boolean;
  prayed_by_me: boolean;
  prayer_count: number;
  wishes: Wish[];
}

const inYear = (year: number, month: number, day: number) => {
  const isLeap = new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1;
  // People born on 29 February celebrate on the 28th in other years.
  const last = month === 2 && !isLeap ? 28 : daysIn(month);
  return `${year}-${String(month).padStart(2, "0")}-${String(Math.min(day, last)).padStart(2, "0")}`;
};

/** The last time this birthday came round, if that was today or at most `within` days ago. */
export const recentBirthday = (day: number, month: number, today: string, within: number): string | null => {
  const year = Number(today.slice(0, 4));
  const thisYear = inYear(year, month, day);
  const last = thisYear <= today ? thisYear : inYear(year - 1, month, day);
  return daysBetween(last, today) <= within ? last : null;
};

/** The months that a birthday at most `within` days ago can be in. */
export const recentMonths = (today: string, within: number) => [
  ...new Set(Array.from({ length: within + 1 }, (_, ago) => Number(addDays(today, -ago).slice(5, 7)))),
];
