import { z } from "zod";
import { requireUser } from "@/server/auth";
import { readBody, route } from "@/server/http";
import { addPlan, listPlans } from "@/server/readingPlans";
import { fields } from "@/server/resources";
import { bibleBooks } from "@/data/bible";
import { isDay } from "@/lib/dates";
import { BIBLE_SCOPES, type BibleScope } from "@/lib/readingPlans";

const day = z.string().refine(isDay, "Please choose a date");
const dates = {
  start_day: day,
  end_day: day,
  read_at: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Please choose the time you will read"),
};

const input = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("bible"),
    scope: z.enum(BIBLE_SCOPES.map((scope) => scope.key) as [BibleScope, ...BibleScope[]]),
    books: z.array(z.enum(bibleBooks.map((book) => book.id) as [string, ...string[]])).max(bibleBooks.length).default([]),
    ...dates,
  }),
  z.object({
    kind: z.literal("book"),
    title: fields.text(200),
    author: fields.optional(200),
    total: z.number("Please enter the number of pages").int().min(1, "Please enter the number of pages").max(5000),
    ...dates,
  }),
]);

export const GET = route(async () => listPlans((await requireUser()).id));

export const POST = route(async (request) => {
  const user = await requireUser();
  return addPlan(user.id, await readBody(request, input));
});
