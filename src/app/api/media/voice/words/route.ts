import { linesFromWords } from "@/lib/film";
import { requireMedia } from "@/server/auth";
import { HttpError, rateLimit, readBody, route } from "@/server/http";
import { hearWords } from "@/server/listen";
import { clipInput, messageClip } from "@/server/voiceClips";

export const maxDuration = 60;

/** Has Google's AI write down what is said in a clip. Someone reads it over before it goes in a video. */
export const POST = route(async (request) => {
  const user = await requireMedia();
  const input = await readBody(request, clipInput);
  if (!process.env.GEMINI_API_KEY) throw new HttpError(503, "The AI helper is not set up yet. Please type the words yourself.");
  await rateLimit("ai", user.id, 30, 3600);
  const clip = await messageClip(input);
  const words = await hearWords({ type: "audio/mp3", data: clip.toString("base64") });
  if (!words) throw new HttpError(503, "The AI helper is busy. Please try again in a moment, or type the words yourself.");
  return { lines: linesFromWords(words) };
});
