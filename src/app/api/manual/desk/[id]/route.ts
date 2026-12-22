import { z } from "zod";
import { requireAdmin } from "@/server/auth";
import { readBody, route } from "@/server/http";
import { chapterText, editChapter, removeChapter, setPublished } from "@/server/manual";
import { chapterInput } from "@/server/manualInput";

type Params = { id: string };

/** The text of a chapter, ready to correct. */
export const GET = route<Params>(async (_request, { id }) => {
  await requireAdmin();
  return { text: await chapterText(id) };
});

export const PUT = route<Params>(async (request, { id }) => {
  await requireAdmin();
  await editChapter(id, await readBody(request, chapterInput));
});

/** Shows a chapter to members, or takes it away from them. */
export const PATCH = route<Params>(async (request, { id }) => {
  await requireAdmin();
  const { published } = await readBody(request, z.object({ published: z.boolean() }));
  await setPublished(id, published);
});

export const DELETE = route<Params>(async (_request, { id }) => {
  await requireAdmin();
  await removeChapter(id);
});
