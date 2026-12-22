import { z } from "zod";
import { requireAdmin, requireUser } from "@/server/auth";
import { col, type Doc } from "@/server/db";
import { rateLimit, readBody, route } from "@/server/http";
import { registerMember, registerWalkIn, registrationInput, walkInInput, withPrograms } from "@/server/programs";

/**
 * ?mine=1 gives a member their own registrations.
 * Otherwise admins get everyone's, narrowed by ?program_id= or ?q= (name or code).
 */
export const GET = route(async (request) => {
  const params = request.nextUrl.searchParams;
  const filter: Record<string, unknown> = {};
  if (params.has("mine")) {
    filter.user_id = (await requireUser()).id;
  } else {
    await requireAdmin();
    const programId = params.get("program_id");
    const search = params.get("q")?.trim().slice(0, 100);
    if (programId) filter.program_id = programId;
    if (search) {
      const pattern = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
      filter.$or = [{ participant_code: pattern }, { name: pattern }];
    }
  }
  const order = params.has("program_id") ? 1 : -1;
  const docs = await (await col("program_registrations")).find(filter).sort({ created_at: order }).toArray();
  return withPrograms(docs);
});

export const POST = route(async (request) => {
  const user = await requireUser();
  const body = await readBody(request, z.looseObject({ walk_in: z.boolean().optional() }));
  let created: Doc;
  if (body.walk_in) {
    created = await registerWalkIn(await requireAdmin(), walkInInput.parse(body));
  } else {
    await rateLimit("register", user.id, 20, 3600);
    created = await registerMember(user, registrationInput.parse(body));
  }
  return (await withPrograms([created]))[0];
});
