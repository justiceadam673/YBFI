import { clock } from "@/lib/teachings";

/** One paragraph of a teaching, with the second in the recording where it begins, when that is known. */
export interface Paragraph {
  at: number | null;
  text: string;
}

/** The parts of the manual, in the order they are shown. Chapters store the name, so renaming one here needs a change to the data too. */
export const SUBJECTS = ["Ministry", "Life", "Wealth", "Strategy", "Business", "Faith", "Leadership", "Family"] as const;
export type Subject = (typeof SUBJECTS)[number];

export const bySubject = <T extends { subject: Subject }>(chapters: readonly T[]) => SUBJECTS.flatMap((subject) => chapters.filter((chapter) => chapter.subject === subject));

export const REPORT_LIMITS = { least: 50, most: 5000 } as const;
export const CHAPTER_CHARS = 400_000;

export interface Report {
  learned: string;
  action: string;
  updated_at: string;
}

/** A chapter as it stands in the list. */
export interface ChapterLine {
  id: string;
  number: number;
  subject: Subject;
  title: string;
  speaker: string | null;
  /** About how long it takes to read. */
  minutes: number;
  reported: boolean;
  /** In each subject the chapters open one after another, each when the report on the one before is written. */
  open: boolean;
}

export interface Chapter extends ChapterLine {
  intro: string | null;
  paragraphs: Paragraph[];
  /** The recording, played on the page. */
  audio_url: string | null;
  /** Where the recording has its own page: the site's Messages page, or somewhere else. */
  audio_link: string | null;
  report: Report | null;
}

/** A report as leaders read it. */
export interface MemberReport extends Report {
  chapter_id: string;
  title: string;
}

/** What an admin sees and changes. */
export interface ChapterDraft {
  id: string;
  subject: Subject;
  title: string;
  speaker: string | null;
  intro: string | null;
  message_id: string | null;
  audio_link: string | null;
  text: string;
  published: boolean;
  reports: number;
}

export interface Recording {
  id: string;
  title: string;
  speaker: string | null;
  /** Whether the site has written down what is said in it. */
  text: "ready" | "waiting" | "failed" | "none";
}

export interface ManualDesk {
  chapters: Omit<ChapterDraft, "text">[];
  recordings: Recording[];
}

const TIMED = /^\[(\d{1,3}(?::\d{1,2}){1,2})\]\s*(.*)$/;
const toSeconds = (time: string) => time.split(":").reduce((sum, part) => sum * 60 + Number(part), 0);

/** A paragraph closes at the end of a sentence after this long, or anywhere after twice as long. */
const PARAGRAPH_SECONDS = 45;
/** The speaker stopped, or people sang. */
const SILENCE_SECONDS = 10;

/** Joins the short phrases that transcription gives into paragraphs that can be read. */
export const joinPhrases = (phrases: readonly (readonly [at: number, text: string])[]): Paragraph[] => {
  const paragraphs: { at: number; text: string }[] = [];
  let last = -Infinity;
  for (const [at, raw] of phrases) {
    const text = raw.replace(/\s+/g, " ").trim();
    if (!text) continue;
    const open = paragraphs[paragraphs.length - 1];
    const long = open ? at - open.at : 0;
    if (!open || at - last >= SILENCE_SECONDS || long >= PARAGRAPH_SECONDS * 2 || (long >= PARAGRAPH_SECONDS && /[.!?]["”’']?$/.test(open.text))) paragraphs.push({ at, text });
    else open.text += ` ${text}`;
    last = at;
  }
  return paragraphs;
};

/**
 * Reads what an admin typed or pasted. A blank line starts a new paragraph, and [12:40] in front says where in
 * the recording it begins. Text with a time on every line comes straight from transcription and is joined.
 */
export const readTranscript = (text: string): Paragraph[] =>
  text
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .flatMap((block): Paragraph[] => {
      const lines = block.split("\n").map((line) => line.trim()).filter(Boolean);
      const phrases: { at: number | null; text: string }[] = [];
      for (const line of lines) {
        const [, time, rest] = line.match(TIMED) ?? [];
        if (time) phrases.push({ at: toSeconds(time), text: rest });
        else if (phrases.length) phrases[phrases.length - 1].text += ` ${line}`;
        else phrases.push({ at: null, text: line });
      }
      const timed = phrases.flatMap(({ at, text: words }) => (at === null ? [] : [[at, words] as const]));
      if (timed.length > 1) return [...phrases.filter((phrase) => phrase.at === null), ...joinPhrases(timed)];
      return phrases.map((phrase) => ({ ...phrase, text: phrase.text.trim() })).filter((phrase) => phrase.text);
    });

export const writeTranscript = (paragraphs: readonly Paragraph[]) => paragraphs.map(({ at, text }) => (at === null ? text : `[${clock(at)}] ${text}`)).join("\n\n");

const WORDS_A_MINUTE = 220;
export const readingMinutes = (paragraphs: readonly Paragraph[]) =>
  Math.max(1, Math.round(paragraphs.reduce((sum, { text }) => sum + text.split(/\s+/).length, 0) / WORDS_A_MINUTE));

/**
 * Numbers the chapters through the whole manual, and opens them in order within each subject. A written report
 * keeps its chapter open when others are added before it.
 */
export const openInOrder = <T extends { subject: Subject; reported: boolean }>(chapters: readonly T[]) =>
  bySubject(chapters).map((chapter, index, all) => ({
    ...chapter,
    number: index + 1,
    open: chapter.reported || all.slice(0, index).every((before) => before.subject !== chapter.subject || before.reported),
  }));
