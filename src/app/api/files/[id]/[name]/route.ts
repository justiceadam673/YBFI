import { requireSignedIn } from "@/server/auth";
import { finishUpload, saveChunk, serveFile } from "@/server/files";
import { HttpError, route } from "@/server/http";

type Params = { id: string; name: string };

/** Serves a stored file. The name is only there to make addresses readable. */
export const GET = route<Params>(async (request, { id }) => serveFile(request, id));
export const HEAD = GET;

/** PUT /api/files/:id/0, /1, /2... stores one piece. */
export const PUT = route<Params>(async (request, { id, name }) => {
  const user = await requireSignedIn();
  await saveChunk(user, id, Number(name), new Uint8Array(await request.arrayBuffer()));
});

/** POST /api/files/:id/finish closes the upload and returns the file's address. */
export const POST = route<Params>(async (_request, { id, name }) => {
  if (name !== "finish") throw new HttpError(404, "Not found");
  return { url: await finishUpload(await requireSignedIn(), id) };
});
