import { z } from "zod";
import { requireCornerMember } from "@/server/auth";
import { isCurrentDay } from "@/server/community";
import { readBody, route } from "@/server/http";
import { fields } from "@/server/resources";
import { signCommitment } from "@/server/tracker";

const input = z.object({
  name: fields.text(200),
  why: fields.text(1000).pipe(z.string().min(20, "Please write a little more about why you want this.")),
  goal_usd: z.number("Please enter your goal in dollars").min(100, "Set a goal of at least $100").max(1_000_000_000_000),
  signed_day: z.string().refine(isCurrentDay, "This is not today. Check the date on your device."),
});

export const POST = route(async (request) => {
  const user = await requireCornerMember();
  await signCommitment(user.id, await readBody(request, input));
});
