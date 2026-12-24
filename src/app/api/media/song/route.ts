import { z } from "zod";
import { looksLikeSound, MAX_SONG_BYTES, songFileAddress } from "@/lib/songLink";
import { requireMedia } from "@/server/auth";
import { HttpError, rateLimit, readBody, route } from "@/server/http";
import { openPublic } from "@/server/publicFetch";

export const maxDuration = 60;

const FETCH_MS = 55_000;
const TOO_LARGE = `This song is larger than ${MAX_SONG_BYTES / 1024 / 1024} MB. Please use a smaller file.`;
const NOT_A_SONG = "This link opens a web page, not a song file. Copy the link of the file itself. In Google Drive, share it with \"Anyone with the link\".";

/** Fetches a song from a link and passes it on to the video maker. Nothing is kept. */
export const POST = route(async (request) => {
  const user = await requireMedia();
  const { link } = await readBody(request, z.object({ link: z.string().trim().min(4, "Please paste the link first").max(2000) }));
  await rateLimit("song-link", user.id, 30, 3600);
  const found = songFileAddress(link);
  if ("problem" in found) throw new HttpError(400, found.problem);

  const source = await openPublic(found.address, AbortSignal.any([request.signal, AbortSignal.timeout(FETCH_MS)]));
  const refuse = (message: string) => {
    source.destroy();
    return new HttpError(400, message);
  };
  if (source.statusCode === 401 || source.statusCode === 403) throw refuse("This song is not open to everyone. Share it with \"Anyone with the link\", or add it from your device.");
  if (source.statusCode !== 200) throw refuse("There is no song at this link any more. Please check it, or add the song from your device.");
  if (Number(source.headers["content-length"] ?? 0) > MAX_SONG_BYTES) throw refuse(TOO_LARGE);

  const chunks = source[Symbol.asyncIterator]() as AsyncIterator<Buffer>;
  const read = () =>
    chunks.next().catch(() => {
      throw refuse("The song stopped loading. Please try again.");
    });
  let first = Buffer.alloc(0);
  while (first.length < 12) {
    const { value, done } = await read();
    if (done) break;
    first = Buffer.concat([first, value]);
  }
  if (!looksLikeSound(first)) throw refuse(NOT_A_SONG);

  let sent = first.length;
  const body = new ReadableStream<Uint8Array>({
    start: (controller) => controller.enqueue(new Uint8Array(first)),
    async pull(controller) {
      try {
        const { value, done } = await chunks.next();
        if (done) return controller.close();
        sent += value.length;
        if (sent > MAX_SONG_BYTES) throw new Error("The song is too large");
        controller.enqueue(new Uint8Array(value));
      } catch (error) {
        source.destroy();
        controller.error(error);
      }
    },
    cancel: () => void source.destroy(),
  });
  // It is never shown as a page of this site, whatever the other website sent.
  return new Response(body, { headers: { "Content-Type": "application/octet-stream", "Content-Security-Policy": "default-src 'none'; sandbox", "Cache-Control": "no-store" } });
});
