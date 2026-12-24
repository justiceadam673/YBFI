import "server-only";
import { col, newId, now, type Doc } from "@/server/db";
import { HttpError } from "@/server/http";
import { requestTranscript } from "@/server/recordings";
import {
  bySubject, openInOrder, readingMinutes, readTranscript, writeTranscript,
  type Chapter, type ChapterDraft, type ChapterLine, type ManualDesk, type MemberReport, type Paragraph, type Report, type Subject,
} from "@/lib/manual";

/** The learning manual of Billionaire's Corner: teachings to read, each with a report to write. */
type ChapterDoc = Doc & {
  subject: Subject;
  title: string;
  speaker: string | null;
  intro: string | null;
  message_id: string | null;
  audio_link: string | null;
  paragraphs: Paragraph[];
  minutes: number;
  published: boolean;
  order: number;
};
type ReportDoc = Doc & Report & { user_id: string; chapter_id: string };
/** Written by src/server/listener.ts, one for each message. Only read here: a chapter keeps its own corrected copy. */
type TranscriptDoc = Doc & { status?: string; parts?: { at: number; text: string }[] };

const chapters = () => col<ChapterDoc>("manual_chapters");
const reports = () => col<ReportDoc>("manual_reports");
const transcripts = () => col<TranscriptDoc>("transcripts");

const listed = async (userId: string) => {
  const [docs, written] = await Promise.all([
    chapters().then((all) => all.find({ published: true }, { projection: { paragraphs: 0 } }).sort({ order: 1 }).toArray()),
    reports().then((all) => all.find({ user_id: userId }, { projection: { chapter_id: 1 } }).toArray()),
  ]);
  const done = new Set(written.map((report) => report.chapter_id));
  return openInOrder(docs.map(({ _id, subject, title, speaker, minutes }) => ({ id: _id, subject, title, speaker, minutes, reported: done.has(_id) })));
};

export const listChapters = (userId: string): Promise<ChapterLine[]> => listed(userId);

const findOpen = async (userId: string, id: string) => {
  const line = (await listed(userId)).find((chapter) => chapter.id === id);
  if (!line) throw new HttpError(404, "This chapter is not in the manual.");
  if (!line.open) throw new HttpError(403, "Write your report on the chapter before this one first.");
  return line;
};

export const getChapter = async (userId: string, id: string): Promise<Chapter> => {
  const line = await findOpen(userId, id);
  const [doc, report] = await Promise.all([
    chapters().then((all) => all.findOne({ _id: id })),
    reports().then((all) => all.findOne({ user_id: userId, chapter_id: id })),
  ]);
  if (!doc) throw new HttpError(404, "This chapter is not in the manual.");
  // The recording may have been deleted since. The text stays readable.
  const message = doc.message_id ? await (await col("messages")).findOne({ _id: doc.message_id }, { projection: { audio_url: 1 } }) : null;
  return {
    ...line,
    intro: doc.intro,
    paragraphs: doc.paragraphs,
    audio_url: message?.audio_url ?? null,
    audio_link: message ? `/messages?play=${message._id}` : doc.audio_link,
    report: report && { learned: report.learned, action: report.action, updated_at: report.updated_at },
  };
};

export const saveReport = async (userId: string, id: string, report: Pick<Report, "learned" | "action">) => {
  await findOpen(userId, id);
  await (await reports()).updateOne({ user_id: userId, chapter_id: id }, { $set: { ...report, updated_at: now() }, $setOnInsert: { _id: newId() } }, { upsert: true });
};

/** Every report one member wrote, newest first, for the leaders of the Corner. */
export const listReports = async (userId: string): Promise<MemberReport[]> => {
  const docs = await (await reports()).find({ user_id: userId }).sort({ updated_at: -1 }).toArray();
  const titles = await (await chapters()).find({ _id: { $in: docs.map((doc) => doc.chapter_id) } }, { projection: { title: 1 } }).toArray();
  return docs.map(({ chapter_id, learned, action, updated_at }) => ({ chapter_id, learned, action, updated_at, title: titles.find((chapter) => chapter._id === chapter_id)?.title ?? "A chapter" }));
};

/*
 * What admins do.
 */

export type ChapterInput = Pick<ChapterDraft, "subject" | "title" | "speaker" | "intro" | "message_id" | "audio_link" | "text">;

const toDoc = async ({ text, ...input }: ChapterInput) => {
  const paragraphs = readTranscript(text);
  if (paragraphs.length === 0) throw new HttpError(400, "Please add the text of the teaching.");
  if (input.message_id && !(await (await col("messages")).findOne({ _id: input.message_id }, { projection: { _id: 1 } }))) throw new HttpError(404, "This recording is no longer on the Messages page.");
  return { ...input, paragraphs, minutes: readingMinutes(paragraphs) };
};

export const getDesk = async (): Promise<ManualDesk> => {
  const [docs, messages, heard, counts] = await Promise.all([
    chapters().then((all) => all.find({}, { projection: { paragraphs: 0 } }).sort({ order: 1 }).toArray()),
    col("messages").then((all) => all.find({}, { projection: { title: 1, speaker: 1 } }).sort({ date: -1, created_at: -1 }).toArray()),
    transcripts().then((all) => all.aggregate<{ _id: string; status?: string; written: boolean }>([{ $project: { status: 1, written: { $gt: [{ $size: { $ifNull: ["$parts", []] } }, 0] } } }]).toArray()),
    reports().then((all) => all.aggregate<{ _id: string; count: number }>([{ $group: { _id: "$chapter_id", count: { $sum: 1 } } }]).toArray()),
  ]);
  const textOf = (id: string) => {
    const transcript = heard.find((item) => item._id === id);
    if (transcript?.written) return "ready";
    return transcript?.status === "failed" ? "failed" : transcript ? "waiting" : "none";
  };
  return {
    chapters: bySubject(docs).map(({ _id, subject, title, speaker, intro, message_id, audio_link, published }) => ({
      id: _id, subject, title, speaker, intro, message_id, audio_link, published, reports: counts.find((item) => item._id === _id)?.count ?? 0,
    })),
    recordings: messages.map(({ _id, title, speaker }) => ({ id: _id, title, speaker: speaker ?? null, text: textOf(_id) })),
  };
};

/** The text of a recording as the site heard it, or of a chapter as it stands now. */
export const recordingText = async (messageId: string) => {
  const parts = (await (await transcripts()).findOne({ _id: messageId }))?.parts ?? [];
  if (parts.length === 0) throw new HttpError(404, "This recording has no text yet.");
  return writeTranscript(parts);
};

/** Puts a recording ahead of the others that are still to be written down. */
export const askForText = async (messageId: string) => {
  if (!(await (await col("messages")).findOne({ _id: messageId }, { projection: { _id: 1 } }))) throw new HttpError(404, "This recording is no longer on the Messages page.");
  await requestTranscript(messageId);
};

export const chapterText = async (id: string) => {
  const chapter = await (await chapters()).findOne({ _id: id });
  if (!chapter) throw new HttpError(404, "This chapter is no longer here.");
  return writeTranscript(chapter.paragraphs);
};

export const addChapter = async (input: ChapterInput) => {
  const all = await chapters();
  const last = await all.find({}, { projection: { order: 1 } }).sort({ order: -1 }).limit(1).next();
  const doc: ChapterDoc = { _id: newId(), ...(await toDoc(input)), published: false, order: (last?.order ?? 0) + 1, created_at: now(), updated_at: now() };
  await all.insertOne(doc);
  return { id: doc._id };
};

const change = async (id: string, set: Partial<ChapterDoc>) => {
  const result = await (await chapters()).updateOne({ _id: id }, { $set: { ...set, updated_at: now() } });
  if (!result.matchedCount) throw new HttpError(404, "This chapter is no longer here.");
};

export const editChapter = async (id: string, input: ChapterInput) => change(id, await toDoc(input));
export const setPublished = (id: string, published: boolean) => change(id, { published });

export const orderChapters = async (ids: string[]) => {
  await (await chapters()).bulkWrite(ids.map((id, index) => ({ updateOne: { filter: { _id: id }, update: { $set: { order: index + 1 } } } })));
};

export const removeChapter = async (id: string) => {
  if (await (await reports()).findOne({ chapter_id: id }, { projection: { _id: 1 } })) {
    throw new HttpError(400, "Billionaires have written reports on this chapter. Take it out of the manual instead, and their reports stay.");
  }
  await (await chapters()).deleteOne({ _id: id });
};
