import { getAccount } from "@/server/auth";
import { col, now } from "@/server/db";
import { HttpError, readBody, route } from "@/server/http";
import { detailsSchema } from "@/lib/details";

/** Saves the details every member must give. It is open to people who haven't given them yet, so it doesn't use requireUser. */
export const PUT = route(async (request) => {
  const account = await getAccount();
  if (!account) throw new HttpError(401, "Please sign in first.");
  const details = await readBody(request, detailsSchema);
  const saved = now();
  await (await col("users")).updateOne(
    { _id: account._id },
    // The address takes the place of the old "Where you live" box.
    { $set: { ...details, location: null, details_at: account.details_at ?? saved, updated_at: saved } },
  );
});
