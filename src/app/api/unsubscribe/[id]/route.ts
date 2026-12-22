import { col } from "@/server/db";
import { HttpError, route } from "@/server/http";
import { optOut, optOutId } from "@/server/mailings";

/** The id comes from the person's own email and can't be guessed, so no sign-in is needed. */
async function addressOf(id: string) {
  const person = await (await col("mailing_people")).findOne({ _id: id, channel: "email" });
  if (!person) throw new HttpError(404, "This link does not work. Please open the full link from your email.");
  return person.to as string;
}

/** Stops the emails. Mail programs also call this from their own unsubscribe button. Opening the link alone changes nothing. */
export const POST = route<{ id: string }>(async (_request, { id }) => {
  const email = await addressOf(id);
  await optOut("email", email);
  return { email };
});

export const DELETE = route<{ id: string }>(async (_request, { id }) => {
  const email = await addressOf(id);
  await (await col("opt_outs")).deleteOne({ _id: optOutId("email", email) });
  return { email };
});
