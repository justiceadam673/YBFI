import "server-only";
import { Binary } from "mongodb";
import { CHUNK_BYTES, UPLOAD_KINDS, type UploadKind } from "@/lib/uploads";
import type { CurrentUser } from "./auth";
import { col, newId, now, type Doc } from "./db";
import { HttpError } from "./http";

const UNFINISHED_HOURS = 6;

export const fileUrl = (file: Doc) => `/api/files/${file._id}/${encodeURIComponent(file.name)}`;

const cleanName = (name: string) => name.normalize("NFKD").replace(/[^\w.-]+/g, "-").replace(/^[-.]+/, "").slice(-100) || "file";

export async function startUpload(user: CurrentUser, input: { kind: UploadKind; name: string; type: string; size: number }) {
  const rule = UPLOAD_KINDS[input.kind];
  if (rule.adminOnly && user.role !== "admin") throw new HttpError(403, "Only admins can upload this.");
  // "audio/webm;codecs=opus" is stored as "audio/webm".
  const type = input.type.split(";")[0].trim().toLowerCase();
  if (!(rule.types as readonly string[]).includes(type)) throw new HttpError(400, "This file type is not supported.");
  if (input.size > rule.maxBytes) throw new HttpError(400, `This file is too large. The limit is ${Math.floor(rule.maxBytes / 1048576)} MB.`);
  const file = {
    _id: newId(),
    kind: input.kind,
    name: cleanName(input.name),
    type,
    size: input.size,
    chunk_bytes: CHUNK_BYTES,
    chunks: Math.ceil(input.size / CHUNK_BYTES),
    owner_id: user.id,
    complete: false,
    created_at: now(),
    expires_at: new Date(Date.now() + UNFINISHED_HOURS * 3_600_000),
  };
  await (await col("files")).insertOne(file);
  return { id: file._id, chunks: file.chunks };
}

async function ownUnfinished(user: CurrentUser, id: string) {
  const file = await (await col("files")).findOne({ _id: id, owner_id: user.id, complete: false });
  if (!file) throw new HttpError(404, "Upload not found");
  return file;
}

export async function saveChunk(user: CurrentUser, id: string, n: number, data: Uint8Array) {
  const file = await ownUnfinished(user, id);
  if (!Number.isInteger(n) || n < 0 || n >= file.chunks) throw new HttpError(400, "Invalid upload piece");
  const expected = n === file.chunks - 1 ? file.size - n * file.chunk_bytes : file.chunk_bytes;
  if (data.byteLength !== expected) throw new HttpError(400, "Upload piece has the wrong size");
  await (await col("file_chunks")).updateOne(
    { _id: `${id}:${n}` },
    { $set: { file_id: id, n, data: new Binary(data), expires_at: file.expires_at } },
    { upsert: true },
  );
}

export async function finishUpload(user: CurrentUser, id: string) {
  const file = await ownUnfinished(user, id);
  const chunks = await col("file_chunks");
  if ((await chunks.countDocuments({ file_id: id })) !== file.chunks) throw new HttpError(400, "The upload is incomplete. Please try again.");
  await chunks.updateMany({ file_id: id }, { $unset: { expires_at: "" } });
  await (await col("files")).updateOne({ _id: id }, { $set: { complete: true }, $unset: { expires_at: "" } });
  return fileUrl(file);
}

/** Refuses a profile picture that isn't a finished upload of the member's own, because changing it later deletes the file. */
export async function checkOwnAvatar(userId: string, url: string) {
  const id = url.match(/^\/api\/files\/([0-9a-f-]{36})\//)?.[1];
  const file = id && (await (await col("files")).findOne({ _id: id, owner_id: userId, kind: "avatar", complete: true }, { projection: { _id: 1 } }));
  if (!file) throw new HttpError(400, "Please add your picture again.");
}

/** Deletes stored files behind the given addresses. Addresses of anything else are ignored. */
export async function deleteFiles(...urls: (string | null | undefined)[]) {
  const ids = urls.map((url) => url?.match(/^\/api\/files\/([0-9a-f-]{36})\//)?.[1]).filter((id): id is string => Boolean(id));
  if (!ids.length) return;
  await (await col("file_chunks")).deleteMany({ file_id: { $in: ids } });
  await (await col("files")).deleteMany({ _id: { $in: ids } });
}

function parseRange(header: string | null, size: number): { start: number; end: number } | null | "invalid" {
  const match = header?.match(/^bytes=(\d*)-(\d*)$/);
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  return start > end || start >= size ? "invalid" : { start, end };
}

/** Streams a file piece by piece, with range support so audio can be skipped through. */
export async function serveFile(request: Request, id: string) {
  const file = await (await col("files")).findOne({ _id: id, complete: true });
  if (!file) throw new HttpError(404, "File not found");
  const etag = `"${file._id}"`;
  const headers = new Headers({
    "Content-Type": file.type,
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=31536000, immutable",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    ETag: etag,
  });
  if (request.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers });

  const range = parseRange(request.headers.get("range"), file.size);
  if (range === "invalid") {
    headers.set("Content-Range", `bytes */${file.size}`);
    return new Response(null, { status: 416, headers });
  }
  const { start, end } = range ?? { start: 0, end: file.size - 1 };
  headers.set("Content-Length", String(end - start + 1));
  if (range) headers.set("Content-Range", `bytes ${start}-${end}/${file.size}`);
  if (request.method === "HEAD") return new Response(null, { status: range ? 206 : 200, headers });

  const chunks = await col("file_chunks");
  let n = Math.floor(start / file.chunk_bytes);
  const last = Math.floor(end / file.chunk_bytes);
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (n > last) return controller.close();
      const chunk = await chunks.findOne({ file_id: id, n });
      if (!chunk) return controller.error(new Error(`Piece ${n} of file ${id} is missing`));
      const bytes: Uint8Array = chunk.data.buffer;
      const offset = n * file.chunk_bytes;
      controller.enqueue(new Uint8Array(bytes.subarray(Math.max(0, start - offset), Math.min(bytes.length, end - offset + 1))));
      n += 1;
    },
  });
  return new Response(body, { status: range ? 206 : 200, headers });
}
