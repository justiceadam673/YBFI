import "server-only";
import { messageNotes } from "@/data/messageNotes";
import { telegramTeachings } from "@/data/telegramTeachings";
import type { CitableSource } from "@/lib/citations";
import { rankByQuestion } from "@/lib/ranking";
import { clock, type Notes } from "@/lib/teachings";
import { TELEGRAM_CHANNEL, UNNAMED_RECORDING } from "@/lib/telegram";
import { coreValues, pillars, visionStatement } from "@/lib/vision";
import { col } from "./db";
import { latestRecordings } from "./telegram";

const MAX_ARTICLES = 40;
const ARTICLE_CHARS = 3000;
/** The free Gemini plan limits how much is sent in a minute. Beyond this, the notes that fit the question least are cut to their summary. */
const MESSAGE_CHARS = 80_000;
const NEW_TELEGRAM = 20;

/**
 * Everything the ministry teaches that GospelBuddy may draw from, as text for the AI, and what each mark in it
 * stands for. Messages and articles come from the database, so a deleted one is never referred to and a new
 * article counts at once. Notes on a new recording are written by src/server/recordings.ts and kept in the
 * database, where they win over the first ones in src/data/messageNotes.ts.
 */
export async function ministryTeachings(question: string) {
  const [messages, saved, newOnTelegram, articles] = await Promise.all([
    (await col("messages")).find({}, { projection: { title: 1, speaker: 1 } }).sort({ created_at: -1 }).toArray(),
    (await col("message_notes")).find({}).toArray(),
    latestRecordings(NEW_TELEGRAM),
    (await col("blog_posts")).find({}, { projection: { title: 1, author_name: 1, content: 1 } }).sort({ created_at: -1 }).limit(MAX_ARTICLES).toArray(),
  ]);
  const citable = new Map<string, CitableSource>();
  const parts: string[] = [];

  const vision = [
    `Vision: ${visionStatement.purpose} ${visionStatement.mission}`,
    `The four pillars: ${pillars.map((p) => `${p.name}, for ${p.problem} (${p.scripture}): ${p.text}`).join(" ")}`,
    `The five core values: ${coreValues.map((v) => `${v.name}: ${v.text}`).join(" ")}`,
  ].join("\n");
  citable.set("V1", { kind: "vision", title: "Our vision and core values", speaker: null, url: "/vision", says: vision });
  parts.push(`YBFI'S VISION AND CORE VALUES [[V1]]\n${vision}`);

  const written = new Map<string, Notes>(saved.map((notes) => [notes._id, notes as unknown as Notes]));
  const noted = messages.flatMap((message) => {
    const notes = written.get(message._id) ?? messageNotes[message._id];
    return notes?.points.length || notes?.summary ? [{ message, notes }] : [];
  });
  let m = 0;
  let room = MESSAGE_CHARS;
  for (const { message, notes } of rankByQuestion(noted, question, ({ message, notes }) => `${message.title} ${notes.summary} ${notes.points.map(([, text]) => text).join(" ")}`)) {
    const mark = `M${++m}`;
    const source = { kind: "message" as const, title: message.title as string, speaker: (message.speaker ?? notes.speaker) as string | null };
    const url = `/messages?play=${message._id}`;
    citable.set(mark, { ...source, url, says: notes.summary });
    const points = notes.points.map(([at, text], i) => {
      citable.set(`${mark}.${i + 1}`, { ...source, url, at, says: text });
      return `[[${mark}.${i + 1}]] (${clock(at)}) ${text}`;
    });
    const heading = `MESSAGE [[${mark}]] "${source.title}"${source.speaker ? ` by ${source.speaker}` : ""}\n${notes.summary}`;
    const full = `${heading}\n${points.join("\n")}`;
    room -= full.length;
    parts.push(room > 0 ? full : heading);
  }

  const titlesOnly: string[] = [];
  const known = new Set(telegramTeachings.map((teaching) => teaching.post));
  // Voice recorder names were replaced by a general title, which says nothing about the subject.
  const added = newOnTelegram.filter((r) => !known.has(r.post) && r.title !== UNNAMED_RECORDING).map((r) => ({ post: r.post, title: r.title, speaker: r.speaker, about: null, written: false }));
  for (const { post, title, speaker, about, written } of [...added, ...telegramTeachings]) {
    const mark = `T${post}`;
    citable.set(mark, { kind: "telegram", title, speaker, url: `https://t.me/${TELEGRAM_CHANNEL}/${post}`, says: about ?? `Only the title is known: "${title}". It can be suggested for listening, but nothing can be said about what it teaches.` });
    const heading = `[[${mark}]] "${title}"${speaker ? ` by ${speaker}` : ""}`;
    if (about) parts.push(`TELEGRAM ${written ? "POST" : "RECORDING"} ${heading}\n${about}`);
    else titlesOnly.push(heading);
  }

  const seen = new Set<string>();
  let a = 0;
  for (const { _id, title, author_name, content } of articles) {
    if (seen.has(content)) continue;
    seen.add(content);
    const mark = `A${++a}`;
    citable.set(mark, { kind: "article", title: title.trim(), speaker: author_name?.trim() || null, url: `/blog?post=${_id}`, says: content.slice(0, ARTICLE_CHARS) });
    parts.push(`ARTICLE [[${mark}]] "${title.trim()}" by ${author_name}\n${content.slice(0, ARTICLE_CHARS)}`);
  }

  parts.push(`TELEGRAM RECORDINGS WITH ONLY A TITLE\n${titlesOnly.join("\n")}`);
  return { text: parts.join("\n\n"), citable };
}
