import { z } from "zod";
import { requireCornerAdmin } from "@/server/auth";
import { isCurrentDay } from "@/server/community";
import { getReport } from "@/server/corner";
import { HttpError, route } from "@/server/http";
import { isDay } from "@/lib/dates";
import { spanAround } from "@/lib/patterns";

const input = z.object({
  today: z.string().refine(isCurrentDay),
  day: z.string().refine(isDay),
  span: z.enum(["day", "week", "month"]),
});

/** What every billionaire did in one day, week or month. */
export const GET = route(async (request) => {
  await requireCornerAdmin();
  const asked = input.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!asked.success) throw new HttpError(400, "Please choose a day. Check the date on your device.");
  const { today, day, span } = asked.data;
  const { from, to } = spanAround(span, day);
  return getReport(from, to, today);
});
