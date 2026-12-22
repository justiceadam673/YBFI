import { z } from "zod";
import { requireUser } from "@/server/auth";
import { readBody, route } from "@/server/http";
import { fields } from "@/server/resources";
import { getTracker, saveHabits, setCount } from "@/server/tracker";
import { isTodayOrYesterday } from "@/lib/dates";
import { HABIT_LIMITS, HABIT_UNITS, type HabitUnit } from "@/lib/habits";

const day = z.string().refine(isTodayOrYesterday, "You can fill in today and yesterday only.");
// The key becomes part of a field name in the database.
const key = z.string().regex(/^[a-z0-9-]{1,40}$/);

const habit = z.object({
  key,
  name: fields.text(HABIT_LIMITS.name),
  unit: z.enum(Object.keys(HABIT_UNITS) as [HabitUnit, ...HabitUnit[]]),
  goal: z.number("Please enter a goal").int().min(1, "A goal is at least 1").max(HABIT_LIMITS.goal),
  every: z.enum(["day", "week"]),
});

const habits = z
  .array(habit)
  .min(1, "Please keep at least one habit")
  .max(HABIT_LIMITS.habits)
  .refine((list) => new Set(list.map((item) => item.key)).size === list.length, "Each habit can be in the tracker once");

export const GET = route(async () => getTracker((await requireUser()).id));

export const POST = route(async (request) => {
  const user = await requireUser();
  const body = await readBody(request, z.object({ day, key, count: z.number().int().min(0).max(HABIT_LIMITS.count) }));
  await setCount(user.id, body.day, body.key, body.count);
});

export const PUT = route(async (request) => {
  const user = await requireUser();
  const body = await readBody(request, z.object({ day, habits }));
  await saveHabits(user.id, body.day, body.habits);
});
