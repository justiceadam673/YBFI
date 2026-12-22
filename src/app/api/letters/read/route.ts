import { z } from "zod";
import { requireAdmin } from "@/server/auth";
import { rateLimit, readBody, route } from "@/server/http";
import { readLetterPage } from "@/server/letters";

export const maxDuration = 60;

/** One page at a time, because Vercel caps a request at 4.5 MB. */
const schema = z.object({ image: z.base64().max(4_000_000, "This picture is too large") });

export const POST = route(async (request) => {
  const user = await requireAdmin();
  const { image } = await readBody(request, schema);
  await rateLimit("letters", user.id, 60, 3600);
  return { text: await readLetterPage(image) };
});
