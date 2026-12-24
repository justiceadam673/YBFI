import { after } from "next/server";
import { z } from "zod";
import { alertTeam } from "@/server/alerts";
import { nameOf, requireCornerMember } from "@/server/auth";
import { isCurrentDay } from "@/server/community";
import { readBody, route } from "@/server/http";
import { fields } from "@/server/resources";
import { saveReview } from "@/server/tracker";
import { addDays, isDay } from "@/lib/dates";

const input = z.object({
  /** The day that was missed, which is always yesterday. */
  day: z.string().refine((day) => isDay(day) && isCurrentDay(addDays(day, 1)), "Only yesterday can be answered for."),
  review: fields.text(1000).pipe(z.string().min(20, "Please write a little more.")),
});

export const POST = route(async (request) => {
  const user = await requireCornerMember();
  const { day, review } = await readBody(request, input);
  await saveReview(user.id, day, review);
  after(() => alertTeam("corner_reasons", { _id: user.id, name: nameOf(user), day }).catch((error) => console.error("Telling the super admin by email failed", error)));
});
