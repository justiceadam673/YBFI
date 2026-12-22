import "server-only";
import { messageNotes } from "@/data/messageNotes";
import { telegramTeachings } from "@/data/telegramTeachings";
import type { CitableSource } from "@/lib/citations";
import { clock } from "@/lib/teachings";
import { TELEGRAM_CHANNEL } from "@/lib/telegram";
import { coreValues, pillars, visionStatement } from "@/lib/vision";
import { col } from "./db";

const MAX_ARTICLES = 40;
const ARTICLE_CHARS = 3000;

/**
 * Everything the ministry teaches that GospelBuddy may draw from, as text for the AI, and what each mark in it
 * stands for. Messages and articles come from the database, so a deleted one is never referred to and a new
 * article counts at once. A new recording needs notes in src/data/messageNotes.ts before it can be used.
 */
export async function ministryTeachings() {
  const [messages, articles] = await Promise.all([
    (await col("messages")).find({}, { projection: { title: 1, speaker: 1 } }).toArray(),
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

  let m = 0;
  for (const message of messages) {
    const notes = messageNotes[message._id];
    if (!notes) continue;
    const mark = `M${++m}`;
    const source = { kind: "message" as const, title: message.title as string, speaker: (message.speaker ?? notes.speaker) as string | null };
    const url = `/messages?play=${message._id}`;
    citable.set(mark, { ...source, url, says: notes.summary });
    const points = notes.points.map(([at, text], i) => {
      citable.set(`${mark}.${i + 1}`, { ...source, url, at, says: text });
      return `[[${mark}.${i + 1}]] (${clock(at)}) ${text}`;
    });
    parts.push(`MESSAGE [[${mark}]] "${source.title}"${source.speaker ? ` by ${source.speaker}` : ""}\n${notes.summary}\n${points.join("\n")}`);
  }

  const titlesOnly: string[] = [];
  for (const { post, title, speaker, about, written } of telegramTeachings) {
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
