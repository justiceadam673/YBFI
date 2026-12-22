import { after, type NextRequest } from "next/server";
import { z } from "zod";
import { tellAsker } from "@/server/alerts";
import { getCurrentUser } from "@/server/auth";
import { col, now, toPublic } from "@/server/db";
import { deleteFiles } from "@/server/files";
import { HttpError, readBody, route } from "@/server/http";
import { forgetRecording } from "@/server/recordings";
import { canChange, resources, type Resource } from "@/server/resources";

type Params = { resource: string; id: string };

async function load(params: Params, action: "update" | "remove") {
  const resource: Resource | null = Object.hasOwn(resources, params.resource) ? resources[params.resource] : null;
  const access = resource?.[action];
  if (!resource || !access) throw new HttpError(404, "Not found");
  const user = await getCurrentUser();
  if (!user) throw new HttpError(401, "Please sign in first.");
  const collection = await col(params.resource);
  const doc = await collection.findOne({ _id: params.id });
  if (!doc) throw new HttpError(404, "Not found");
  if (!canChange(access, doc, user)) throw new HttpError(403, "You don't have permission to do this.");
  return { resource, collection, doc, user };
}

export const PATCH = route<Params>(async (request: NextRequest, params) => {
  const { resource, collection, doc, user } = await load(params, "update");
  const raw = await readBody(request, z.record(z.string(), z.unknown()));
  const parsed: Record<string, unknown> = (resource.patch ?? resource.input).partial().parse(raw);
  // Keep only what was sent, so defaults never overwrite fields the caller left out.
  const sent = Object.fromEntries(Object.entries(parsed).filter(([key]) => key in raw));
  if (params.resource === "questions" && sent.answer) sent.answered_at = now();
  const problem = resource.check?.({ ...doc, ...sent });
  if (problem) throw new HttpError(400, problem);
  if (!Object.keys(sent).length) throw new HttpError(400, "Nothing to change");
  const updated = await collection.findOneAndUpdate({ _id: params.id }, { $set: { ...sent, updated_at: now() } }, { returnDocument: "after" });
  await deleteFiles(...(resource.files ?? []).filter((key) => key in sent && sent[key] !== doc[key]).map((key) => doc[key]));
  if (params.resource === "messages" && updated!.audio_url !== doc.audio_url) await forgetRecording(params.id);
  // Only the first answer is emailed, so correcting a typo doesn't write to the person again.
  if (params.resource === "questions" && sent.answer && !doc.answer) {
    after(() => tellAsker(updated!).catch((error) => console.error("Emailing an answer failed", error)));
  }
  const item = toPublic(updated!, resource.hidden);
  return resource.view ? resource.view(item, updated!, user) : item;
});

export const DELETE = route<Params>(async (_request, params) => {
  const { resource, collection, doc } = await load(params, "remove");
  await collection.deleteOne({ _id: params.id });
  if (resource.children) await (await col(resource.children.collection)).deleteMany({ [resource.children.field]: params.id });
  await deleteFiles(...(resource.files ?? []).map((key) => doc[key]));
  if (params.resource === "messages") await forgetRecording(params.id);
});
