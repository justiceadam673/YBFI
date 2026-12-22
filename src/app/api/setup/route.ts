import { timingSafeEqual, createHash } from "node:crypto";
import { z } from "zod";
import { requireUser } from "@/server/auth";
import { col, now } from "@/server/db";
import { HttpError, rateLimit, readBody, route } from "@/server/http";

const hasAdmin = async () => Boolean(await (await col("users")).findOne({ role: "admin" }, { projection: { _id: 1 } }));

export const GET = route(async () => {
  await requireUser();
  return { needs_admin: Boolean(process.env.ADMIN_SETUP_CODE) && !(await hasAdmin()) };
});

/** Turns the signed-in person into the first admin. Closed once any admin exists. */
export const POST = route(async (request) => {
  const user = await requireUser();
  await rateLimit("setup", "all", 10, 900);
  const { code } = await readBody(request, z.object({ code: z.string().max(200) }));
  const expected = process.env.ADMIN_SETUP_CODE;
  const digest = (value: string) => createHash("sha256").update(value).digest();
  if (!expected || (await hasAdmin()) || !timingSafeEqual(digest(code), digest(expected))) throw new HttpError(403, "This code is not valid.");
  await (await col("users")).updateOne({ _id: user.id }, { $set: { role: "admin", updated_at: now() } });
});
