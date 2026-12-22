import "server-only";
import { execFile } from "node:child_process";
import { mkdtemp, open, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { promisify } from "node:util";
import ffmpeg from "ffmpeg-static";
import { col } from "./db";
import { siteUrl } from "./email";

/** The AI keeps the right times, and makes nothing up, only when it hears a short part at once. */
export const PART_SECONDS = 300;

/** The ending the cutting program needs, and the name Google's AI knows the sound by. */
const FORMATS: Record<string, [ending: string, type: string]> = {
  "audio/mpeg": ["mp3", "audio/mp3"], "audio/mp3": ["mp3", "audio/mp3"],
  "audio/wav": ["wav", "audio/wav"], "audio/x-wav": ["wav", "audio/wav"],
  "audio/ogg": ["ogg", "audio/ogg"], "audio/aac": ["aac", "audio/aac"], "audio/webm": ["webm", "audio/webm"],
  "audio/mp4": ["m4a", "audio/m4a"], "audio/x-m4a": ["m4a", "audio/m4a"],
};

export type Sound = { type: string; data: string };

async function* bytesOf(address: string): AsyncGenerator<Uint8Array> {
  const id = address.match(/^\/api\/files\/([0-9a-f-]{36})\//)?.[1];
  if (id) {
    for await (const chunk of (await col("file_chunks")).find({ file_id: id }).sort({ n: 1 })) yield chunk.data.buffer;
    return;
  }
  // The first recordings are part of the site itself. Nothing is fetched from other websites.
  if (!/^\/audio\/[\w-]+\.mp3$/.test(address)) throw new Error("The recording is not on this site");
  const response = await fetch(new URL(address, siteUrl()));
  if (!response.ok || !response.body) throw new Error(`The recording could not be opened: ${response.status}`);
  yield* response.body as unknown as AsyncIterable<Uint8Array>;
}

async function formatOf(address: string) {
  const id = address.match(/^\/api\/files\/([0-9a-f-]{36})\//)?.[1];
  const file = id ? await (await col("files")).findOne({ _id: id, complete: true }) : { type: extname(address) === ".mp3" ? "audio/mpeg" : "" };
  const format = file && FORMATS[file.type];
  if (!format) throw new Error("The recording is missing or of an unknown kind");
  return format;
}

/** Cuts a recording of this site into parts of five minutes, and gives a way to read each one. The files are removed afterwards. */
export async function withParts<T>(address: string, use: (count: number, read: (n: number) => Promise<Sound>) => Promise<T>): Promise<T> {
  const [ending, type] = await formatOf(address);
  const folder = await mkdtemp(join(tmpdir(), "recording-"));
  try {
    const whole = join(folder, `whole.${ending}`);
    const target = await open(whole, "w");
    try {
      for await (const bytes of bytesOf(address)) await target.write(bytes);
    } finally {
      await target.close();
    }
    // The sound is copied as it is, which takes seconds and keeps the times exact.
    await promisify(execFile)(
      ffmpeg!,
      ["-v", "error", "-i", whole, "-vn", "-c", "copy", "-f", "segment", "-segment_time", String(PART_SECONDS), "-reset_timestamps", "1", join(folder, `part-%04d.${ending}`)],
      { timeout: 60_000 },
    );
    const parts = (await readdir(folder)).filter((name) => name.startsWith("part-")).sort();
    return await use(parts.length, async (n) => ({ type, data: await readFile(join(folder, parts[n]), "base64") }));
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
