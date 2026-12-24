import "server-only";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { col, newId, now, type Doc } from "./db";
import { HttpError } from "./http";
import type { CornerRole } from "@/lib/corner";

const COOKIE = "ybfi_session";
const SESSION_DAYS = 30;

export type CurrentUser = {
  id: string;
  email: string | null;
  display_name: string | null;
  avatar_url: string | null;
  role: "admin" | "user";
  /** May use the media team's workspace. Admins always may. */
  is_media: boolean;
  /** What they may do with other members' records in Billionaire's Corner. */
  corner_role: CornerRole | null;
  /** May open Billionaire's Corner: approved by its leaders, or one of them. */
  in_corner: boolean;
  /** Hasn't filled in /details or has no picture yet, so the members' pages stay closed. */
  needs_details: boolean;
};

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

export const hashPassword = (password: string) => bcrypt.hash(password, 11);

// Compared against when an account doesn't exist, so timing doesn't reveal that.
const DUMMY_HASH = bcrypt.hashSync(randomBytes(16).toString("hex"), 11);

export async function checkPassword(password: string, hash: string | null | undefined) {
  const matches = await bcrypt.compare(password, hash || DUMMY_HASH);
  return Boolean(hash) && matches;
}

export async function startSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  // Only a hash is stored, so a copy of the database can't be used to sign in.
  await (await col("sessions")).insertOne({ _id: sha256(token), user_id: userId, created_at: now(), expires_at: expires });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" && !process.env.INSECURE_COOKIES,
    sameSite: "lax",
    path: "/",
    expires,
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await (await col("sessions")).deleteOne({ _id: sha256(token) });
  jar.delete(COOKIE);
}

export async function endAllSessions(userId: string) {
  await (await col("sessions")).deleteMany({ user_id: userId });
}

/** The signed-in account document, or null. Looked up once per request. */
export const getAccount = cache(async (): Promise<Doc | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const session = await (await col("sessions")).findOne({ _id: sha256(token) });
  if (!session || session.expires_at < new Date()) return null;
  return (await col("users")).findOne({ _id: session.user_id });
});

const superAdminEmail = () => process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase() || null;

/** The one account named in the SUPER_ADMIN_EMAIL setting. Emails are unique and members can't change theirs. */
export const isSuperAdmin = (account: Doc) => superAdminEmail() !== null && account.email === superAdminEmail();

/** Finds that account in a search with $or. */
export const superAdminFilter = () => (superAdminEmail() ? [{ email: superAdminEmail() }] : []);

export const isAdmin = (account: Doc) => account.role === "admin" || isSuperAdmin(account);

export const isMedia = (account: Doc) => isAdmin(account) || account.media_team === true;

export const cornerRole = (account: Doc): CornerRole | null => (isSuperAdmin(account) ? "super" : account.corner_admin === true ? "admin" : null);

export const inCorner = (account: Doc) => cornerRole(account) !== null || account.corner_access === "approved";

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const account = await getAccount();
  if (!account) return null;
  return {
    id: account._id,
    email: account.email ?? null,
    display_name: account.display_name ?? null,
    avatar_url: account.avatar_url ?? null,
    role: isAdmin(account) ? "admin" : "user",
    is_media: isMedia(account),
    corner_role: cornerRole(account),
    in_corner: inCorner(account),
    needs_details: !account.details_at || !account.avatar_url,
  };
}

/** Someone signed in who has given the details every member must give. */
export function checkMember(user: CurrentUser | null): CurrentUser {
  if (!user) throw new HttpError(401, "Please sign in first.");
  if (user.needs_details) throw new HttpError(403, "Please fill in your details first. Reload this page to do that.");
  return user;
}

/** Someone signed in, even if they still have to give their details. Only for what the details page itself needs. */
export async function requireSignedIn(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new HttpError(401, "Please sign in first.");
  return user;
}

export async function requireUser(): Promise<CurrentUser> {
  return checkMember(await getCurrentUser());
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== "admin") throw new HttpError(403, "Only admins can do this.");
  return user;
}

export async function requireMedia(): Promise<CurrentUser> {
  const user = await requireUser();
  if (!user.is_media) throw new HttpError(403, "Only the media team can do this.");
  return user;
}

/** Someone who was let into Billionaire's Corner. Everything members do there needs this. */
export async function requireCornerMember(): Promise<CurrentUser> {
  const user = await requireUser();
  if (!user.in_corner) throw new HttpError(403, "Billionaire's Corner is only open to approved billionaires.");
  return user;
}

/** The same for a page: everyone else is sent to where they can ask to join. */
export async function cornerPageUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/auth");
  if (!user.in_corner) redirect("/billionaires-corner/join");
  return user;
}

/** The super admin, or someone they chose to follow the members of Billionaire's Corner. */
export async function requireCornerAdmin(): Promise<CurrentUser & { corner_role: CornerRole }> {
  const user = await requireUser();
  if (!user.corner_role) throw new HttpError(403, "Only the super admin and the Corner's admins can do this.");
  return { ...user, corner_role: user.corner_role };
}

export async function requireSuperAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.corner_role !== "super") throw new HttpError(403, "Only the super admin can do this.");
  return user;
}

export const nameOf = (user: CurrentUser) => user.display_name || user.email?.split("@")[0] || "Member";

/** Makes a single-use password link token. */
export async function createResetToken(userId: string, hours: number) {
  const token = randomBytes(32).toString("base64url");
  const resets = await col("password_resets");
  await resets.deleteMany({ user_id: userId });
  await resets.insertOne({ _id: sha256(token), user_id: userId, expires_at: new Date(Date.now() + hours * 3_600_000) });
  return token;
}

export async function redeemResetToken(token: string, password: string) {
  const reset = await (await col("password_resets")).findOneAndDelete({ _id: sha256(token) });
  if (!reset || reset.expires_at < new Date()) {
    throw new HttpError(400, "This link has expired or was already used. Please ask for a new one.");
  }
  await (await col("users")).updateOne(
    { _id: reset.user_id },
    { $set: { password_hash: await hashPassword(password), updated_at: now() } },
  );
  await endAllSessions(reset.user_id);
  return reset.user_id as string;
}

export async function createUser(input: { email: string; password: string; display_name: string }) {
  const created = now();
  const user = {
    _id: newId(),
    email: input.email,
    password_hash: await hashPassword(input.password),
    role: "user",
    display_name: input.display_name,
    avatar_url: null,
    bio: null,
    created_at: created,
    updated_at: created,
  };
  try {
    await (await col("users")).insertOne(user);
  } catch (error: any) {
    if (error?.code === 11000) throw new HttpError(409, "This email is already registered. Please sign in instead.");
    throw error;
  }
  return user;
}
