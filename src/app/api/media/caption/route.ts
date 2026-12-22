import { z } from "zod";
import { PLATFORMS, TONES } from "@/lib/media";
import { askAi, captionPrompt } from "@/server/ai";
import { requireMedia } from "@/server/auth";
import { rateLimit, readBody, route } from "@/server/http";

export const maxDuration = 60;

const schema = z.object({ about: z.string().trim().min(5, "Please say a little more").max(2000), platform: z.enum(PLATFORMS), tone: z.enum(TONES) });

export const POST = route(async (request) => {
  const user = await requireMedia();
  await rateLimit("ai", user.id, 30, 3600);
  const { about, platform, tone } = await readBody(request, schema);
  const answer = await askAi(captionPrompt, [{ role: "user", content: `Platform: ${platform}\nTone: ${tone}\nThe post is about:\n${about}` }], { maxTokens: 2048 });
  return { captions: answer.split(/^\s*-{3,}\s*$/m).map((caption) => caption.trim()).filter(Boolean) };
});
