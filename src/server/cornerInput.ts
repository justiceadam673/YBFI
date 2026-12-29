import "server-only";
import { z } from "zod";
import { fields } from "@/server/resources";
import { bibleBooks } from "@/data/bible";
import { isDay } from "@/lib/dates";
import { HABIT_LIMITS, HABIT_UNITS, PERIODS, type HabitUnit } from "@/lib/habits";
import { BIBLE_SCOPES, type BibleScope } from "@/lib/readingPlans";
import { CURRENCIES, MONEY_KINDS, type MoneyEntry } from "@/lib/wealth";

/* What members, and the super admin for them, may send to Billionaire's Corner. */

// The key becomes part of a field name in the database.
export const habitKey = z.string().regex(/^[a-z0-9-]{1,40}$/);

const habit = z.object({
  key: habitKey,
  name: fields.text(HABIT_LIMITS.name),
  unit: z.enum(Object.keys(HABIT_UNITS) as [HabitUnit, ...HabitUnit[]]),
  goal: z.number("Please enter a goal").int().min(1, "A goal is at least 1").max(HABIT_LIMITS.goal),
  every: z.enum(PERIODS),
});

export const habits = z
  .array(habit)
  .min(1, "Please keep at least one habit")
  .max(HABIT_LIMITS.habits)
  .refine((list) => new Set(list.map((item) => item.key)).size === list.length, "Each habit can be in the tracker once");

const day = z.string().refine(isDay, "Please choose a date");
export const readAt = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Please choose the time you will read");
const dates = {
  start_day: day,
  end_day: day,
  read_at: readAt,
};

export const planInput = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("bible"),
    scope: z.enum(BIBLE_SCOPES.map((scope) => scope.key) as [BibleScope, ...BibleScope[]]),
    books: z.array(z.enum(bibleBooks.map((book) => book.id) as [string, ...string[]])).max(bibleBooks.length).default([]),
    ...dates,
  }),
  z.object({
    kind: z.literal("book"),
    title: fields.text(200),
    author: fields.optional(200),
    total: z.number("Please enter the number of pages").int().min(1, "Please enter the number of pages").max(5000),
    ...dates,
  }),
]);

export const moneyInput = z
  .object({
    kind: z.enum(["worth", ...MONEY_KINDS.map((kind) => kind.key)] as [MoneyEntry["kind"], ...MoneyEntry["kind"][]]),
    day: z.string().refine((day) => isDay(day) && Date.parse(day) < Date.now() + 14 * 3_600_000, "Please choose today or an earlier day"),
    amount: z.number("Please enter an amount").min(-1e15).max(1e15),
    currency: z.enum(CURRENCIES),
    rate: z.number().positive("Please enter how many naira make one dollar.").max(1e7).nullable().default(null),
    note: fields.optional(200),
  })
  // Someone who owes more than they own has a worth below zero.
  .refine((entry) => entry.kind === "worth" || entry.amount > 0, "Please enter an amount above zero");
