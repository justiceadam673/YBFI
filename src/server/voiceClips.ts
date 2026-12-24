import "server-only";
import { z } from "zod";
import { CLIP_LEAD, CLIP_TAIL, MAX_CLIP_SECONDS } from "@/lib/film";
import { col } from "./db";
import { HttpError } from "./http";
import { cutClip } from "./recording";

export const clipInput = z.object({
  message: z.string().max(60),
  from: z.coerce.number().min(0).max(86_400),
  seconds: z.coerce.number().min(1).max(MAX_CLIP_SECONDS + CLIP_LEAD + CLIP_TAIL),
});

/** Part of a message as an MP3, for the media team's videos. */
export async function messageClip({ message, from, seconds }: z.output<typeof clipInput>) {
  const found = await (await col("messages")).findOne({ _id: message }, { projection: { audio_url: 1 } });
  if (!found) throw new HttpError(404, "This message is no longer on the site.");
  const clip = await cutClip(found.audio_url, from, seconds);
  if (!clip) throw new HttpError(400, "The message is shorter than that. Please choose an earlier point.");
  return clip;
}
