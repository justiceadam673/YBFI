import { requireAdmin } from "@/server/auth";
import { col } from "@/server/db";
import { rateLimit, readBody, route } from "@/server/http";
import { allowance, createMailing, mailingInput, withCounts } from "@/server/mailings";

export const GET = route(async () => {
  await requireAdmin();
  const mailings = await (await col("mailings")).find().sort({ created_at: -1 }).limit(50).toArray();
  return { mailings: await withCounts(mailings), allowance: await allowance() };
});

/** Saves a message and the people it goes to. Emails go out from the page, or from the next scheduled run if it is closed. */
export const POST = route(async (request) => {
  const admin = await requireAdmin();
  await rateLimit("mailing", admin.id, 60, 3600);
  return createMailing(admin, await readBody(request, mailingInput));
});
