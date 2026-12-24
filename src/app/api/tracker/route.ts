import { z } from "zod";
import { requireCornerMember } from "@/server/auth";
import { isCurrentDay } from "@/server/community";
import { readBody, route } from "@/server/http";
import { habitKey as key, habits } from "@/server/cornerInput";
import { getTracker, requireOpenDay, saveHabits, setCount } from "@/server/tracker";
import { HABIT_LIMITS } from "@/lib/habits";

const day = z.string().refine(isCurrentDay, "Only today can be filled in.");

export const GET = route(async () => getTracker((await requireCornerMember()).id));

export const POST = route(async (request) => {
  const user = await requireCornerMember();
  const body = await readBody(request, z.object({ day, key, count: z.number().int().min(0).max(HABIT_LIMITS.count) }));
  await requireOpenDay(user.id, body.day);
  await setCount(user.id, body.day, body.key, body.count);
});

export const PUT = route(async (request) => {
  const user = await requireCornerMember();
  const body = await readBody(request, z.object({ day, habits }));
  await saveHabits(user.id, body.day, body.habits);
});
