import { requireAdmin } from "@/server/auth";
import { HttpError, route } from "@/server/http";
import { allowance, findMailing, sendWaiting, withCounts } from "@/server/mailings";

export const maxDuration = 60;

/** Sends the next emails of this message, for about 20 seconds. The page calls it again until all have gone. */
export const POST = route<{ id: string }>(async (_request, { id }) => {
  await requireAdmin();
  const mailing = await findMailing(id);
  if (mailing.channel !== "email") throw new HttpError(400, "WhatsApp messages are sent from your own phone.");
  await sendWaiting(id, 20_000);
  return { mailing: (await withCounts([mailing]))[0], allowance: await allowance() };
});
