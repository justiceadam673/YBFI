import { z } from "zod";
import { requireAdmin } from "@/server/auth";
import { readBody, route } from "@/server/http";
import { getLetterhead, saveLetterhead } from "@/server/letters";

const line = (max: number) => z.string().trim().max(max);
const link = line(300).refine((v) => !v || (URL.canParse(v) && new URL(v).protocol === "https:"), "Please use a full link that starts with https://");
const schema = z.object({
  motto: line(80), phone: line(60), email: line(100), address: line(120),
  website: link, telegram: link, whatsapp: link, signatory: line(100), role: line(200),
});

export const GET = route(async () => {
  await requireAdmin();
  return getLetterhead();
});

export const PUT = route(async (request) => {
  await requireAdmin();
  await saveLetterhead(await readBody(request, schema));
});
