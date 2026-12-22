export const TELEGRAM_CHANNEL = "YoungBuildersFoundation";

export type TelegramRecording = {
  post: number;
  title: string;
  speaker: string | null;
  /** When it was posted, as an ISO date. */
  posted_at: string;
  url: string;
};

export const UNNAMED_RECORDING = "New recording";

const NEW_FOR_DAYS = 14;

export const isNewRecording = (recording: TelegramRecording, at = Date.now()) =>
  at - Date.parse(recording.posted_at) < NEW_FOR_DAYS * 86_400_000;

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " " };

const plain = (html: string) =>
  html
    .replace(/<[^>]*>/g, "")
    .replace(/&#(\d{1,6});/g, (_, code) => String.fromCodePoint(Math.min(Number(code), 0x10ffff)))
    .replace(/&([a-z]+);/g, (whole, name) => ENTITIES[name] ?? whole)
    .trim();

/** Turns a file name such as "Faith_Seminar-Day 1.aac" into a title. Phone recorder names say nothing, so they get a general one. */
function titleOf(name: string) {
  const title = name.replace(/\.(aac|mp3|m4a|ogg|opus|wav)$/i, "").replace(/_+/g, " ").replace(/\s+/g, " ").trim();
  return !title || /^(audio|record\s?\d+|[\d\s:-]+)$/i.test(title) ? UNNAMED_RECORDING : title;
}

/** Reads the recordings, newest first, out of the channel's public page (https://t.me/s/...). */
export function readRecordings(page: string): TelegramRecording[] {
  const found = new Map<number, TelegramRecording>();
  for (const block of page.split("tgme_widget_message_wrap").slice(1)) {
    const postedAt = block.match(/<time[^>]*datetime="([^"]+)"/)?.[1];
    if (!postedAt || Number.isNaN(Date.parse(postedAt))) continue;
    // One post can hold several files, each with its own number.
    for (const file of block.split("tgme_widget_message_document_wrap").slice(1)) {
      const post = Number(file.match(/href="https:\/\/t\.me\/[^/"]+\/(\d+)/)?.[1]);
      const name = plain(file.match(/_document_title[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? "");
      const extra = plain(file.match(/_document_extra[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? "");
      const isAudio = /_document_icon[^"]*\baudio\b/.test(file) || /\.(aac|mp3|m4a|ogg|opus|wav)$/i.test(name);
      if (!post || !isAudio) continue;
      const namesSpeaker = extra && !/^[\d.]+ [KMG]?B$/.test(extra) && !/^(<unknown>|audiotrim|young builders foundation.*)$/i.test(extra);
      found.set(post, {
        post,
        title: titleOf(name),
        speaker: namesSpeaker ? extra : null,
        posted_at: new Date(postedAt).toISOString(),
        url: `https://t.me/${TELEGRAM_CHANNEL}/${post}`,
      });
    }
  }
  return [...found.values()].sort((a, b) => b.post - a.post);
}

/** The number of the oldest post on a page, used to ask for the page before it. */
export const oldestPost = (page: string) => {
  const posts = [...page.matchAll(/data-post="[^"/]+\/(\d+)"/g)].map((match) => Number(match[1]));
  return posts.length ? Math.min(...posts) : null;
};
