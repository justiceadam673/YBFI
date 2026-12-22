import { z } from "zod";
import { requireAdmin } from "@/server/auth";
import { col, type Doc, now, toPublic } from "@/server/db";
import { deleteFiles } from "@/server/files";
import { HttpError, readBody, route } from "@/server/http";
import { checkOpening, programInput } from "@/server/programs";

export const PATCH = route<{ id: string }>(async (request, { id }) => {
  await requireAdmin();
  const raw = await readBody(request, z.record(z.string(), z.unknown()));
  const parsed = programInput.partial().parse(raw);
  const changes = Object.fromEntries(Object.entries(parsed).filter(([key]) => key in raw));
  if (!Object.keys(changes).length) throw new HttpError(400, "Nothing to change");
  const programs = await col("programs");
  if ("registration_opens_at" in changes || "registration_deadline" in changes) {
    const current: Doc | null = await programs.findOne({ _id: id });
    checkOpening({ ...current, ...changes } as Parameters<typeof checkOpening>[0]);
  }
  const before = await programs.findOneAndUpdate({ _id: id }, { $set: { ...changes, updated_at: now() } }, { returnDocument: "before" });
  if (!before) throw new HttpError(404, "Program not found");
  if ("image_url" in changes && changes.image_url !== before.image_url) await deleteFiles(before.image_url);
  return toPublic({ ...before, ...changes }, ["created_by"]);
});

/** Removes a program nobody is registered for. One with registrations can only be hidden, so people's records and tags never go with it. */
export const DELETE = route<{ id: string }>(async (_request, { id }) => {
  await requireAdmin();
  const registered = await (await col("program_registrations")).countDocuments({ program_id: id });
  if (registered) {
    throw new HttpError(409, `${registered} ${registered === 1 ? "person is" : "people are"} registered for this programme, so it can't be deleted. Hide it instead.`);
  }
  const program = await (await col("programs")).findOneAndDelete({ _id: id });
  if (!program) throw new HttpError(404, "Program not found");
  await deleteFiles(program.image_url);
});
