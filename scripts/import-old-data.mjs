/*
 * TEMPORARY: copies the old site's data into the new one. Delete it after the switch.
 *
 *   IMPORT_KEY=... node scripts/import-old-data.mjs <tables folder> <work folder> <new site address>
 *
 * The tables folder holds one JSON array per old table (messages.json, profiles.json, ...),
 * plus auth_users.json. Tables that are missing are skipped. Files are downloaded from the old
 * storage, made smaller where that helps, and sent along. It is safe to run again: records
 * that already exist are left as they are. Needs ffmpeg and ffprobe.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";

const [tablesDir, workDir, site] = process.argv.slice(2);
const key = process.env.IMPORT_KEY;
if (!tablesDir || !workDir || !site || !key) throw new Error("Usage: IMPORT_KEY=... node scripts/import-old-data.mjs <tables> <work> <site>");
mkdirSync(workDir, { recursive: true });

const CHUNK = 2 * 1024 * 1024;
const STORAGE = "/storage/v1/object/public/";
const table = (name) => {
  const path = join(tablesDir, `${name}.json`);
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : [];
};
const uuidOf = (text) => createHash("sha256").update(text).digest("hex").slice(0, 32).replace(/^(.{8})(.{4}).(.{3}).(.{3})(.{12}).*$/, "$1-$2-4$3-8$4-$5");
const date = (value) => (value ? new Date(value).toISOString() : null);

async function send(method, query, body) {
  const raw = body instanceof Uint8Array;
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetch(`${site}/api/import${query}`, {
        method,
        headers: { "x-import-key": key, "Content-Type": raw ? "application/octet-stream" : "application/json", ...(process.env.IMPORT_COOKIE ? { cookie: process.env.IMPORT_COOKIE } : {}) },
        body: raw ? body : body && JSON.stringify(body),
      });
      const text = await response.text();
      if (!response.ok) throw new Error(`${method} ${query} answered ${response.status}: ${text.slice(0, 300)}`);
      return JSON.parse(text);
    } catch (error) {
      if (attempt >= 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
    }
  }
}

const TYPES = { ".mp3": "audio/mpeg", ".webm": "audio/webm", ".m4a": "audio/mp4", ".wav": "audio/wav", ".ogg": "audio/ogg", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".pdf": "application/pdf" };
const probe = (path, entries) => execFileSync("ffprobe", ["-v", "error", "-select_streams", entries.startsWith("stream") ? "v:0" : "a:0", "-show_entries", entries, "-of", "csv=p=0", path], { encoding: "utf8" }).trim();

/** Speech at more than 64 kbps becomes 48 kbps mono; photos wider than 1600 px are scaled down. Returns the smaller file. */
function shrink(path, type) {
  const target = `${path}.small${type.startsWith("audio") ? ".mp3" : ".jpg"}`;
  if (existsSync(target)) return { path: target, type: type.startsWith("audio") ? "audio/mpeg" : "image/jpeg" };
  const partial = target.replace(".small", ".partial");
  if (type === "audio/mpeg" && Number(probe(path, "format=bit_rate")) > 64_000) {
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", path, "-vn", "-ac", "1", "-b:a", "48k", partial]);
  } else if (type === "image/jpeg" && statSync(path).size > 400_000) {
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", path, "-vf", "scale='min(1600,iw)':'min(1600,ih)':force_original_aspect_ratio=decrease", "-q:v", "4", partial]);
  } else return { path, type };
  if (statSync(partial).size >= statSync(path).size) return { path, type };
  renameSync(partial, target);
  return { path: target, type: type.startsWith("audio") ? "audio/mpeg" : "image/jpeg" };
}

const moved = new Map();
const failed = [];
let bytesSent = 0;

/** Copies one old file and returns its new address. */
async function move(url, kind) {
  if (!url) return null;
  if (!url.includes(STORAGE)) return url;
  if (moved.has(url)) return moved.get(url);
  const id = uuidOf(url);
  const name = decodeURIComponent(url.split("/").pop());
  const type = TYPES[extname(name).toLowerCase()];
  if (!type) throw new Error(`Unknown file type: ${name}`);
  const original = join(workDir, id);
  if (!existsSync(original)) {
    const response = await fetch(url);
    if (!response.ok) {
      failed.push(`${name} (${response.status})`);
      return url;
    }
    writeFileSync(`${original}.part`, Buffer.from(await response.arrayBuffer()));
    renameSync(`${original}.part`, original);
  }
  const final = shrink(original, type);
  const bytes = readFileSync(final.path);
  const chunks = Math.ceil(bytes.length / CHUNK);
  for (let n = 0; n < chunks; n += 1) await send("PUT", `?file=${id}&n=${n}`, new Uint8Array(bytes.subarray(n * CHUNK, (n + 1) * CHUNK)));
  const safeName = name.replace(/^\d{13}-/, "").replace(/[^\w.-]+/g, "-").slice(-100);
  await send("POST", "", { collection: "files", docs: [{ _id: id, kind, name: safeName, type: final.type, size: bytes.length, chunk_bytes: CHUNK, chunks, owner_id: null, complete: true, created_at: new Date().toISOString() }] });
  bytesSent += bytes.length;
  const address = `/api/files/${id}/${encodeURIComponent(safeName)}`;
  moved.set(url, address);
  return address;
}

const base = ({ id, created_at, ...rest }) => ({ _id: id, ...rest, created_at: date(created_at) });
const each = async (rows, change) => {
  const docs = [];
  for (const row of rows) docs.push(await change(row));
  return docs;
};
const withFiles = (rows, fields) => each(rows, async (row) => {
  const doc = base(row);
  for (const [field, kind] of Object.entries(fields)) doc[field] = await move(doc[field], kind);
  return doc;
});

const out = {};
for (const name of ["announcements", "blog_comments", "book_reviews", "contact_submissions"]) out[name] = table(name).map(base);
out.questions = table("questions").map((row) => ({ ...base(row), answered_at: date(row.answered_at), user_id: null }));
out.donations = table("donations").map((row) => ({ ...base(row), amount: Number(row.amount), user_id: null }));
out.testimonies = table("testimonies").map((row) => ({ ...base(row), user_id: null, amen_by: [] }));
out.prayer_requests = table("prayer_requests").map(({ prayer_count, ...row }) => ({
  ...base(row), name: row.is_anonymous ? "Anonymous" : row.name, user_id: null, legacy_prayer_count: prayer_count ?? 0,
  prayed_by: [], status: "open", answer_note: null, answered_at: null,
}));
out.gallery_images = await withFiles(table("gallery_images"), { image_url: "gallery" });
out.blog_posts = await withFiles(table("blog_posts"), { image_url: "blog" });
out.books = await withFiles(table("books"), { cover_image_url: "book-cover", file_url: "book-file" });
out.visions_dreams = (await withFiles(table("visions_dreams"), { background_image_url: "vision-image", audio_url: "vision-audio" })).map((doc) => ({ ...doc, user_id: null }));
out.messages = (await withFiles(table("messages"), { audio_url: "message" })).map((doc) => ({
  ...doc, is_voice_note: doc.is_voice_note ?? false, speaker: doc.speaker ?? null,
  audio_url: doc.audio_url.includes("/") ? doc.audio_url : `/audio/${doc.audio_url}`,
}));

const accounts = table("auth_users");
if (accounts.length) {
  const profiles = new Map(table("profiles").map((p) => [p.user_id, p]));
  const admins = new Set(table("user_roles").filter((r) => r.role === "admin").map((r) => r.user_id));
  out.users = await each(accounts.filter((a) => !a.deleted_at), async (account) => {
    const profile = profiles.get(account.id) ?? {};
    return {
      _id: account.id,
      // A missing email must not be stored as null twice, so it is left out.
      ...(account.email ? { email: account.email.trim().toLowerCase() } : {}),
      password_hash: account.encrypted_password || null,
      role: admins.has(account.id) ? "admin" : "user",
      display_name: profile.display_name ?? account.raw_user_meta_data?.display_name ?? null,
      avatar_url: await move(profile.avatar_url, "avatar"),
      bio: profile.bio ?? null, phone: profile.phone ?? null, location: profile.location ?? null,
      created_at: date(account.created_at), updated_at: date(profile.updated_at ?? account.updated_at ?? account.created_at),
    };
  });

  const registrations = table("program_registrations").sort((a, b) => a.created_at.localeCompare(b.created_at));
  const seen = new Set();
  out.program_registrations = await each(registrations, async (row) => {
    const doc = base(row);
    // The old site saved walk-ins under the admin who typed them in.
    if (row.email?.endsWith("@walkin.ybfi")) doc.user_id = null;
    const memberKey = `${row.program_id}:${row.user_id}`;
    if (doc.user_id && row.tag_status !== "rejected") {
      if (!seen.has(memberKey)) doc.member_key = memberKey;
      else if (admins.has(row.user_id)) doc.user_id = null;
      seen.add(memberKey);
    }
    doc.photo_url = await move(doc.photo_url, "tag-photo");
    doc.custom_field_values = doc.custom_field_values ?? {};
    for (const field of ["tag_sent_at", "tag_notified_at", "tag_notice_seen_at"]) doc[field] = date(doc[field]);
    if (!doc.participant_code) delete doc.participant_code;
    return doc;
  });
  out.programs = (await withFiles(table("programs"), { image_url: "program" })).map((doc) => ({
    ...doc, custom_fields: doc.custom_fields ?? [],
    registration_count: registrations.filter((r) => r.program_id === doc._id).length,
  }));
}

for (const [collection, docs] of Object.entries(out)) {
  let added = 0;
  for (let i = 0; i < docs.length; i += 25) added += (await send("POST", "", { collection, docs: docs.slice(i, i + 25) })).added;
  if (docs.length) console.log(`${collection}: ${docs.length} in the old data, ${added} added`);
}
const leftovers = JSON.stringify(out).match(/https?:\/\/[^"\\\s]*(supabase\.co|lovable\.(app|dev))[^"\\\s]*/g) ?? [];
console.log(`${moved.size} files, ${(bytesSent / 1048576).toFixed(1)} MB`);
if (failed.length) console.log("Files that could not be copied:", failed);
if (leftovers.length) console.log("Old addresses still in the text:", [...new Set(leftovers)]);
console.log("On the new site now:", await send("GET", ""));
if (failed.length) process.exitCode = 1;
