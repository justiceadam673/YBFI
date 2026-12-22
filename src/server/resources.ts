import "server-only";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { nameOf, type CurrentUser } from "./auth";
import type { Doc } from "./db";

/**
 * The simple collections, served by src/app/api/[resource].
 * Each one says who may read and write it; the server checks this on every call.
 * Anything not listed here has its own route.
 */
type Access = "anyone" | "member" | "owner" | "admin";

export type Resource = {
  read: Access;
  create: Access;
  update?: Access;
  remove?: Access;
  /** What a create call may contain. Unknown fields are dropped. */
  input: z.ZodObject;
  /** What an update may contain, when that differs from `input`. */
  patch?: z.ZodObject;
  /** Fields the server fills in on create. They win over what was sent. */
  stamp?: (user: CurrentUser | null, input: any) => Record<string, unknown>;
  /** Fields never returned. */
  hidden?: string[];
  filters?: string[];
  sort?: Record<string, 1 | -1>;
  files?: string[];
  children?: { collection: string; field: string };
  /** Last chance to adjust one item for the person reading it. */
  view?: (item: any, doc: Doc, user: CurrentUser | null) => any;
};

const text = (max: number) => z.string().trim().min(1, "This field is required").max(max);
const optional = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);
const email = z.string().trim().toLowerCase().pipe(z.email("Please enter a valid email address")).pipe(z.string().max(200));
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Please choose a date");
/** Only files kept on this site, so a page can't be made to load something from elsewhere. */
const file = z.string().max(500).regex(/^\/(api\/files|images|audio)\/[^\s"'<>\\]+$/, "Please upload the file first");
const optionalFile = file.nullish().or(z.literal("")).transform((v) => v || null);

export const fields = { text, optional, email, day, file, optionalFile };

const memberName = (key: string) => (user: CurrentUser | null) => ({ user_id: user!.id, [key]: nameOf(user!) });

export const resources: Record<string, Resource> = {
  announcements: {
    read: "anyone", create: "admin", update: "admin", remove: "admin",
    input: z.object({ title: text(200), content: text(5000) }),
  },
  messages: {
    read: "anyone", create: "admin", update: "admin", remove: "admin",
    input: z.object({ title: text(200), date: day, speaker: optional(200), audio_url: file, is_voice_note: z.boolean().default(false) }),
    files: ["audio_url"],
  },
  gallery_images: {
    read: "anyone", create: "admin", update: "admin", remove: "admin",
    input: z.object({ title: optional(200), image_url: file }),
    files: ["image_url"],
  },
  blog_posts: {
    read: "anyone", create: "admin", update: "admin", remove: "admin",
    input: z.object({ title: text(300), content: text(100_000), author_name: text(200), image_url: optionalFile }),
    files: ["image_url"],
    children: { collection: "blog_comments", field: "post_id" },
  },
  blog_comments: {
    read: "anyone", create: "member", remove: "owner",
    input: z.object({ post_id: text(60), comment: text(3000) }),
    stamp: memberName("name"), hidden: ["user_id"], filters: ["post_id"], sort: { created_at: 1 },
  },
  books: {
    read: "anyone", create: "admin", update: "admin", remove: "admin",
    input: z.object({ title: text(300), author: text(200), description: optional(5000), cover_image_url: file, file_url: file }),
    files: ["cover_image_url", "file_url"],
    children: { collection: "book_reviews", field: "book_id" },
  },
  book_reviews: {
    read: "anyone", create: "member", remove: "owner",
    input: z.object({ book_id: text(60), review: text(3000), rating: z.number().int().min(1).max(5) }),
    stamp: memberName("user_name"), hidden: ["user_id"], filters: ["book_id"],
  },
  questions: {
    read: "admin", create: "anyone", update: "admin", remove: "admin",
    input: z.object({ name: text(200), email, question: text(5000) }),
    patch: z.object({ answer: text(10_000) }),
    stamp: (user, input) => ({
      answer: null, answered_at: null, user_id: user?.id ?? null,
      name: user ? nameOf(user) : input.name, email: user?.email ?? input.email,
    }),
    hidden: ["user_id"],
  },
  contact_submissions: {
    read: "admin", create: "anyone", remove: "admin",
    input: z.object({ name: text(200), email, message: text(5000) }),
  },
  donations: {
    read: "admin", create: "anyone", update: "admin",
    input: z.object({
      donor_name: text(200), donor_email: email, donor_phone: text(40),
      amount: z.number().positive("Please enter an amount").max(1_000_000_000), payment_method: text(60),
    }),
    patch: z.object({ status: z.enum(["pending", "confirmed", "failed"]), transaction_reference: optional(200) }),
    stamp: (user) => ({ status: "pending", transaction_reference: null, user_id: user?.id ?? null }),
    hidden: ["user_id"],
  },
  visions_dreams: {
    read: "member", create: "member", update: "owner", remove: "owner",
    input: z.object({
      title: text(200), description: text(10_000), category: z.enum(["dream", "vision"]), status: text(40), date_received: day,
      scripture_reference: optional(500), reflection_notes: optional(10_000),
      background_image_url: optionalFile, audio_url: optionalFile,
    }),
    stamp: memberName("dreamer_name"), hidden: ["user_id"],
    files: ["background_image_url", "audio_url"],
    view: (item, doc, user) => ({ ...item, can_edit: canChange("owner", doc, user) }),
  },
};

export function canChange(access: Access, doc: Doc | null, user: CurrentUser | null) {
  if (access === "anyone") return true;
  if (!user) return false;
  if (user.role === "admin" || access === "member") return true;
  return access === "owner" && Boolean(doc?.user_id) && doc!.user_id === user.id;
}

export function filterFrom(request: NextRequest, resource: Resource) {
  const filter: Record<string, string> = {};
  for (const key of resource.filters ?? []) {
    const value = request.nextUrl.searchParams.get(key);
    if (value) filter[key] = value;
  }
  return filter;
}
