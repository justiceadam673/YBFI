import { z } from "zod";
import { requireAdmin } from "@/server/auth";
import { readBody, route } from "@/server/http";
import { addChapter, getDesk, orderChapters } from "@/server/manual";
import { chapterInput } from "@/server/manualInput";

/** What admins see of the learning manual: every chapter, and the recordings one can be made from. */
export const GET = route(async () => {
  await requireAdmin();
  return getDesk();
});

export const POST = route(async (request) => {
  await requireAdmin();
  return addChapter(await readBody(request, chapterInput));
});

/** Puts the chapters in this order. */
export const PUT = route(async (request) => {
  await requireAdmin();
  const { ids } = await readBody(request, z.object({ ids: z.array(z.string()).min(1).max(500) }));
  await orderChapters(ids);
});
