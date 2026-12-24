import { requireMedia } from "@/server/auth";
import { rateLimit, route } from "@/server/http";
import { clipInput, messageClip } from "@/server/voiceClips";

export const maxDuration = 60;

/** GET /api/media/voice?message=<id>&from=<seconds>&seconds=<length> sends one part of a recording as an MP3. */
export const GET = route(async (request) => {
  const user = await requireMedia();
  const input = clipInput.parse(Object.fromEntries(request.nextUrl.searchParams));
  await rateLimit("voice-clip", user.id, 120, 3600);
  const clip = await messageClip(input);
  return new Response(new Uint8Array(clip), { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, max-age=3600" } });
});
