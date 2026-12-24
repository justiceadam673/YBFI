import { getAccount } from "@/server/auth";
import { col, now } from "@/server/db";
import { checkOwnAvatar, deleteFiles } from "@/server/files";
import { HttpError, readBody, route } from "@/server/http";
import { fields } from "@/server/resources";
import { detailsSchema } from "@/lib/details";

/** Saves the details every member must give. It is open to people who haven't given them yet, so it doesn't use requireUser. */
export const PUT = route(async (request) => {
  const account = await getAccount();
  if (!account) throw new HttpError(401, "Please sign in first.");
  const { avatar_url, ...details } = await readBody(request, detailsSchema.safeExtend({ avatar_url: fields.optionalFile }));
  const photo = avatar_url ?? account.avatar_url;
  if (!photo) throw new HttpError(400, "Please add your picture");
  if (photo !== account.avatar_url) await checkOwnAvatar(account._id, photo);
  const saved = now();
  await (await col("users")).updateOne(
    { _id: account._id },
    // The address takes the place of the old "Where you live" box.
    { $set: { ...details, avatar_url: photo, location: null, details_at: account.details_at ?? saved, updated_at: saved } },
  );
  if (photo !== account.avatar_url) await deleteFiles(account.avatar_url);
});
