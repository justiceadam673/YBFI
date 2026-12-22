import "server-only";
import { z } from "zod";
import { fields } from "@/server/resources";
import { CHAPTER_CHARS, SUBJECTS } from "@/lib/manual";

const link = z.string().trim().max(1000).refine((value) => URL.canParse(value) && new URL(value).protocol === "https:", "Please paste a full link that starts with https://");

export const chapterInput = z.object({
  subject: z.enum(SUBJECTS),
  title: fields.text(200),
  speaker: fields.optional(200),
  intro: fields.optional(2000),
  message_id: z.string().max(100).nullable().default(null),
  audio_link: link.nullish().or(z.literal("")).transform((value) => value || null),
  text: z.string().max(CHAPTER_CHARS, "This text is too long for one chapter. Split it into two."),
});
