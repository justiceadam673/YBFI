import "server-only";
import { oldestPost, readRecordings, TELEGRAM_CHANNEL, type TelegramRecording } from "@/lib/telegram";

const CHECK_EVERY_SECONDS = 15 * 60;
const RETRY_AFTER_MS = 5 * 60_000;
/** Live stream notices can fill the newest page, so older ones are read too when needed. */
const MAX_PAGES = 3;

let retryAt = 0;

/**
 * The newest recordings in the ministry's public Telegram channel. Only titles and links are read:
 * the audio stays on Telegram. If Telegram can't be reached, the site simply shows none.
 */
export async function latestRecordings(limit: number): Promise<TelegramRecording[]> {
  if (Date.now() < retryAt) return [];
  const recordings: TelegramRecording[] = [];
  try {
    let before: number | null = null;
    for (let page = 0; page < MAX_PAGES && recordings.length < limit; page += 1) {
      const response: Response = await fetch(`https://t.me/s/${TELEGRAM_CHANNEL}${before ? `?before=${before}` : ""}`, {
        next: { revalidate: CHECK_EVERY_SECONDS },
        signal: AbortSignal.timeout(3000),
      });
      if (!response.ok) throw new Error(`Telegram answered ${response.status}`);
      const html = await response.text();
      recordings.push(...readRecordings(html));
      before = oldestPost(html);
      if (!before || before <= 1) break;
    }
  } catch (error) {
    retryAt = Date.now() + RETRY_AFTER_MS;
    console.error("Could not read the Telegram channel", error);
  }
  return recordings.slice(0, limit);
}
