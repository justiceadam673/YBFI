import { requireAdmin, requireUser } from "@/server/auth";
import { col, newId, now, toPublic } from "@/server/db";
import { readBody, route } from "@/server/http";
import { checkOpening, programInput } from "@/server/programs";

/** Active programs, soonest first. ?all=1 gives admins every program, newest first. */
export const GET = route(async (request) => {
  const all = request.nextUrl.searchParams.has("all");
  await (all ? requireAdmin() : requireUser());
  const programs = await (await col("programs"))
    .find(all ? {} : { is_active: true })
    .sort(all ? { created_at: -1 } : { start_date: 1 })
    .toArray();
  return programs.map((program) => ({ registration_count: 0, ...toPublic(program, ["created_by"]) }));
});

export const POST = route(async (request) => {
  const admin = await requireAdmin();
  const input = await readBody(request, programInput.partial({ is_active: true, custom_fields: true }));
  checkOpening(input);
  const program = { _id: newId(), is_active: true, custom_fields: [], ...input, registration_count: 0, created_by: admin.id, created_at: now() };
  await (await col("programs")).insertOne(program);
  return toPublic(program, ["created_by"]);
});
