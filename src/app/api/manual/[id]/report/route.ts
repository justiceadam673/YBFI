import { z } from "zod";
import { requireCornerMember } from "@/server/auth";
import { readBody, route } from "@/server/http";
import { saveReport } from "@/server/manual";
import { REPORT_LIMITS } from "@/lib/manual";

const answer = z.string().trim().min(REPORT_LIMITS.least, `Please write at least ${REPORT_LIMITS.least} letters in each answer.`).max(REPORT_LIMITS.most);

export const PUT = route<{ id: string }>(async (request, { id }) => {
  const user = await requireCornerMember();
  await saveReport(user.id, id, await readBody(request, z.object({ learned: answer, action: answer })));
});
