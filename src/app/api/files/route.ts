import { z } from "zod";
import { UPLOAD_KINDS, type UploadKind } from "@/lib/uploads";
import { requireUser } from "@/server/auth";
import { startUpload } from "@/server/files";
import { rateLimit, readBody, route } from "@/server/http";

const schema = z.object({
  kind: z.enum(Object.keys(UPLOAD_KINDS) as [UploadKind, ...UploadKind[]]),
  name: z.string().min(1).max(300),
  type: z.string().max(100),
  size: z.number().int().positive("This file is empty"),
});

export const POST = route(async (request) => {
  const user = await requireUser();
  if (user.role !== "admin") await rateLimit("upload", user.id, 20, 3600);
  return startUpload(user, await readBody(request, schema));
});
