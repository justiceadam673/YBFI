import { requireCornerRole } from "@/server/auth";
import { isCurrentDay } from "@/server/community";
import { getOverview } from "@/server/corner";
import { HttpError, route } from "@/server/http";

export const GET = route(async (request) => {
  const role = await requireCornerRole();
  const today = request.nextUrl.searchParams.get("day") ?? "";
  if (!isCurrentDay(today)) throw new HttpError(400, "This is not today. Check the date on your device.");
  return getOverview(role, today);
});
