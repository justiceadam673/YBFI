import "server-only";
import { randomUUID } from "node:crypto";
import { MongoClient, type Collection, type Db } from "mongodb";

/** Every document uses a string uuid as its _id, the same ids the old database had. */
export type Doc = { _id: string; [key: string]: any };

const store = globalThis as typeof globalThis & { __ybfiDb?: Promise<Db> };

async function connect(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  const client = new MongoClient(uri, {
    maxPoolSize: 10,
    maxIdleTimeMS: 30_000,
    serverSelectionTimeoutMS: 8_000,
  });
  await client.connect();
  const db = client.db(process.env.MONGODB_DB || "ybfi");
  await ensureIndexes(db);
  return db;
}

export function getDb(): Promise<Db> {
  if (!store.__ybfiDb) {
    store.__ybfiDb = connect().catch((error) => {
      // Let the next request try again instead of caching the failure.
      store.__ybfiDb = undefined;
      throw error;
    });
  }
  return store.__ybfiDb;
}

export async function col<T extends Doc = Doc>(name: string): Promise<Collection<T>> {
  return (await getDb()).collection<T>(name);
}

export const newId = () => randomUUID();
export const now = () => new Date().toISOString();

/** Turns a stored document into what the API returns: `_id` becomes `id`, private fields are dropped. */
export function toPublic(doc: Doc, hidden: readonly string[] = []) {
  const { _id, ...rest } = doc;
  for (const key of hidden) delete rest[key];
  return { id: _id, ...rest } as { id: string; [key: string]: any };
}

async function ensureIndexes(db: Db) {
  const byDate = ["announcements", "messages", "gallery_images", "blog_posts", "books", "questions",
    "donations", "contact_submissions", "visions_dreams", "media_tasks", "media_files", "prayer_requests", "testimonies"];
  await Promise.all([
    db.collection("users").createIndex({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: "string" } } }),
    db.collection("sessions").createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    db.collection("sessions").createIndex({ user_id: 1 }),
    db.collection("password_resets").createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    db.collection("rate_limits").createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    // Abandoned uploads carry expires_at; finished ones don't, so they are kept.
    db.collection("files").createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    db.collection("file_chunks").createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    db.collection("file_chunks").createIndex({ file_id: 1, n: 1 }, { unique: true }),
    db.collection("blog_comments").createIndex({ post_id: 1, created_at: 1 }),
    db.collection("book_reviews").createIndex({ book_id: 1, created_at: -1 }),
    db.collection("programs").createIndex({ start_date: 1 }),
    db.collection("program_registrations").createIndex({ program_id: 1, created_at: 1 }),
    db.collection("program_registrations").createIndex({ user_id: 1 }),
    db.collection("program_registrations").createIndex({ participant_code: 1 }, { unique: true, partialFilterExpression: { participant_code: { $type: "string" } } }),
    // One registration per member per program. Walk-ins have no member_key.
    db.collection("program_registrations").createIndex({ member_key: 1 }, { unique: true, partialFilterExpression: { member_key: { $type: "string" } } }),
    db.collection("prayer_encouragements").createIndex({ prayer_id: 1, created_at: 1 }),
    db.collection("birthday_wishes").createIndex({ card_id: 1, created_at: 1 }),
    db.collection("daily_walk").createIndex({ user_id: 1, day: 1 }, { unique: true }),
    db.collection("tracker_days").createIndex({ user_id: 1, day: 1 }, { unique: true }),
    db.collection("corner_seasons").createIndex({ start_day: 1 }, { unique: true }),
    db.collection("reading_plans").createIndex({ challenge_id: 1 }, { partialFilterExpression: { challenge_id: { $type: "string" } } }),
    db.collection("corner_messages").createIndex({ to: 1, created_at: -1 }),
    db.collection("reading_notes").createIndex({ user_id: 1, plan_id: 1, created_at: -1 }),
    db.collection("money_entries").createIndex({ user_id: 1, day: -1 }),
    db.collection("reading_plans").createIndex({ user_id: 1, created_at: 1 }),
    db.collection("manual_chapters").createIndex({ published: 1, order: 1 }),
    db.collection("manual_reports").createIndex({ user_id: 1, chapter_id: 1 }, { unique: true }),
    db.collection("manual_reports").createIndex({ chapter_id: 1 }),
    db.collection("mailings").createIndex({ created_at: -1 }),
    db.collection("mailing_people").createIndex({ mailing_id: 1, to: 1 }, { unique: true }),
    db.collection("mailing_people").createIndex({ mailing_id: 1, status: 1 }),
    db.collection("mailing_people").createIndex({ channel: 1, claimed_at: 1 }),
    ...byDate.map((name) => db.collection(name).createIndex({ created_at: -1 })),
  ]);
}
