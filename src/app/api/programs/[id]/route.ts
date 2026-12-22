import { z } from "zod";
import { requireAdmin } from "@/server/auth";
import { col, now, toPublic } from "@/server/db";
import { deleteFiles } from "@/server/files";
import { HttpError, readBody, route } from "@/server/http";
import { programInput } from "@/server/programs";

export const PATCH = route<{ id: string }>(async (request, { id }) => {
  await requireAdmin();
  const raw = await readBody(request, z.record(z.string(), z.unknown()));
  const parsed = programInput.partial().parse(raw);
  const changes = Object.fromEntries(Object.entries(parsed).filter(([key]) => key in raw));
  if (!Object.keys(changes).length) throw new HttpError(400, "Nothing to change");
  const before = await (await col("programs")).findOneAndUpdate({ _id: id }, { $set: { ...changes, updated_at: now() } }, { returnDocument: "before" });
  if (!before) throw new HttpError(404, "Program not found");
  if ("image_url" in changes && changes.image_url !== before.image_url) await deleteFiles(before.image_url);
  return toPublic({ ...before, ...changes }, ["created_by"]);
});

/** Removes a program together with its registrations. */
export const DELETE = route<{ id: string }>(async (_request, { id }) => {
  await requireAdmin();
  const program = await (await col("programs")).findOneAndDelete({ _id: id });
  if (!program) throw new HttpError(404, "Program not found");
  const registrations = await col("program_registrations");
  const photos = await registrations.find({ program_id: id }, { projection: { photo_url: 1 } }).toArray();
  await registrations.deleteMany({ program_id: id });
  await deleteFiles(program.image_url, ...photos.map((r) => r.photo_url));
});
