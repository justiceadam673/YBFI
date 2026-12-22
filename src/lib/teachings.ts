export type TeachingKind = "message" | "telegram" | "article" | "vision";

/** A teaching a GospelBuddy answer draws from. The answer refers to it as [1], or as [1 at 12:40] for a moment in it. */
export type TeachingSource = {
  n: number;
  kind: TeachingKind;
  title: string;
  speaker: string | null;
  url: string;
  /** Where in the recording the thoughts are taught, in seconds, earliest first. */
  moments: number[];
};

export const SOURCE_MARK = /\[\d+(?: at [\d:]+)?\]/;

export const clock = (seconds: number) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(Math.floor(seconds % 60)).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
};

export const momentUrl = (source: TeachingSource, at?: number) => (at === undefined ? source.url : `${source.url}&at=${at}`);

/** The source and moment a mark such as "[2 at 12:40]" stands for. */
export function readMark(mark: string, sources: TeachingSource[]) {
  const [, n, time] = mark.match(/^\[(\d+)(?: at ([\d:]+))?\]$/) ?? [];
  const source = sources.find((s) => s.n === Number(n));
  return source && { source, at: source.moments.find((at) => clock(at) === time) };
}

/** The answer as plain text for copying and sharing, with its teachings and their addresses at the end. */
export const withSources = (content: string, sources: TeachingSource[] | undefined, origin: string) =>
  sources?.length
    ? `${content}\n\nFrom YBFI teachings:\n${sources
        .map((s) => `[${s.n}] ${s.title}${s.speaker ? `, ${s.speaker}` : ""}: ${new URL(momentUrl(s, s.moments[0]), origin)}`)
        .join("\n")}`
    : content;

/** One thought in a recording, with the second where it begins. */
export type Point = [at: number, text: string];

/** What GospelBuddy knows about one recording. */
export type Notes = { speaker: string | null; summary: string; points: Point[] };

/** How far the work on a recording is: turning it into text, and writing the notes. */
export type ListeningStatus = "none" | "waiting" | "working" | "done" | "failed";

export const MAX_POINTS = 60;
export const MAX_POINT_CHARS = 600;
export const MAX_SUMMARY_CHARS = 1500;

/** Reads "MM:SS" or "H:MM:SS". Anything else gives null. */
export function readClock(time: string) {
  if (!/^\d{1,3}(:[0-5]?\d){1,2}$/.test(time.trim())) return null;
  return time.trim().split(":").reduce((sum, part) => sum * 60 + Number(part), 0);
}
