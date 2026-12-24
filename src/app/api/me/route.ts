import { z } from "zod";
import { deleteAccount } from "@/server/accounts";
import { checkPassword, cornerRole, endSession, getAccount, isAdmin, isMedia, requireUser } from "@/server/auth";
import { col, now, type Doc } from "@/server/db";
import { checkOwnAvatar, deleteFiles } from "@/server/files";
import { HttpError, rateLimit, readBody, route } from "@/server/http";
import { fields } from "@/server/resources";
import { DETAIL_KEYS } from "@/lib/details";

const view = (account: Doc) => ({
  user: { id: account._id, email: account.email ?? "" },
  is_admin: isAdmin(account),
  is_media: isMedia(account),
  corner_role: cornerRole(account),
  profile: {
    id: account._id,
    user_id: account._id,
    display_name: account.display_name ?? null,
    avatar_url: account.avatar_url ?? null,
    bio: account.bio ?? null,
    location: account.location ?? null,
    ...Object.fromEntries(DETAIL_KEYS.map((key) => [key, account[key] ?? null])),
    created_at: account.created_at,
    updated_at: account.updated_at,
  },
});

/** Who is signed in, or null. */
export const GET = route(async () => {
  const account = await getAccount();
  return Response.json(account ? view(account) : null);
});

const schema = z.object({
  display_name: fields.text(50),
  bio: fields.optional(1000),
  avatar_url: fields.file,
});

export const PATCH = route(async (request) => {
  const user = await requireUser();
  const raw = await readBody(request, z.record(z.string(), z.unknown()));
  const parsed = schema.partial().parse(raw);
  const changes = Object.fromEntries(Object.entries(parsed).filter(([key]) => key in raw));
  if (!Object.keys(changes).length) throw new HttpError(400, "Nothing to change");
  if (changes.avatar_url && changes.avatar_url !== user.avatar_url) await checkOwnAvatar(user.id, changes.avatar_url);
  const account = await (await col("users")).findOneAndUpdate({ _id: user.id }, { $set: { ...changes, updated_at: now() } }, { returnDocument: "after" });
  if ("avatar_url" in changes && user.avatar_url !== changes.avatar_url) await deleteFiles(user.avatar_url);
  return view(account!);
});

/** Someone deletes their own account. The password shows that it is really them, and not someone holding their phone. */
export const DELETE = route(async (request) => {
  const account = await getAccount();
  if (!account) throw new HttpError(401, "Please sign in first.");
  await rateLimit("delete-account", account._id, 10, 900);
  const { password } = await readBody(request, z.object({ password: z.string().min(1, "Please enter your password").max(200) }));
  if (!(await checkPassword(password, account.password_hash))) throw new HttpError(400, "This password is not correct.");
  await deleteAccount(account);
  await endSession();
});
