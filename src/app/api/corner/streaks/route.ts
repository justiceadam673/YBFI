import { z } from "zod";
import { requireCornerAdmin } from "@/server/auth";
import { isCurrentDay } from "@/server/community";
import { changeStreaks } from "@/server/corner";
import { readBody, route } from "@/server/http";

const input = z.object({
  today: z.string().refine(isCurrentDay, "This is not today. Check the date on your device."),
  change: z.enum(["restore", "reset"]),
});

/** Restores or resets every billionaire's streak at once. */
export const POST = route(async (request) => {
  const reader = await requireCornerAdmin();
  const { today, change } = await readBody(request, input);
  return { people: await changeStreaks(reader, today, change) };
});
