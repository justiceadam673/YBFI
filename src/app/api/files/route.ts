import { z } from "zod";
import { UPLOAD_KINDS, type UploadKind } from "@/lib/uploads";
import { checkMember, requireSignedIn } from "@/server/auth";
import { startUpload } from "@/server/files";
import { rateLimit, readBody, route } from "@/server/http";

const schema = z.object({
  kind: z.enum(Object.keys(UPLOAD_KINDS) as [UploadKind, ...UploadKind[]]),
  name: z.string().min(1).max(300),
  type: z.string().max(100),
  size: z.number().int().positive("This file is empty"),
});

export const POST = route(async (request) => {
  const user = await requireSignedIn();
  if (user.role !== "admin") await rateLimit("upload", user.id, 20, 3600);
  const input = await readBody(request, schema);
  // The details page asks for a picture, so that one upload is open before the rest of the site.
  if (input.kind !== "avatar") checkMember(user);
  return startUpload(user, input);
});
