import { z } from "zod";
import { askAi, scripturePrompt } from "@/server/ai";
import { requireUser } from "@/server/auth";
import { rateLimit, readBody, route } from "@/server/http";

export const maxDuration = 60;

const schema = z.object({
  description: z.string().trim().min(1, "Description is required").max(10_000),
  title: z.string().max(200).default(""),
  category: z.enum(["dream", "vision"]).default("dream"),
});

export const POST = route(async (request) => {
  const user = await requireUser();
  await rateLimit("ai", user.id, 30, 3600);
  const { description, title, category } = await readBody(request, schema);
  const label = category === "vision" ? "Vision" : "Dream";
  const question = `${label} Title: "${title}"\n\nDescription: "${description}"\n\nSuggest the most relevant Bible scripture references for this ${category}.`;
  return { scripture: await askAi(scripturePrompt, [{ role: "user", content: question }], { maxTokens: 2048, temperature: 0.3 }) };
});
