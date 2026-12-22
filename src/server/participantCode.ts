import "server-only";
import { col } from "./db";

const SMALL_WORDS = new Set(["a", "an", "and", "at", "by", "for", "from", "in", "of", "on", "the", "to", "with"]);

/** "Emergence Camp Meeting 2026" starting in 2026 becomes "ECM26", and "Emergence" becomes "EME26". */
export const programmePrefix = (title: string, startDate?: string | null) => {
  const words = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f'’]/g, "")
    .toUpperCase()
    .match(/[A-Z]+/g)
    ?.filter((word) => !SMALL_WORDS.has(word.toLowerCase())) ?? [];
  const letters = words.length > 1 ? words.slice(0, 4).map((word) => word[0]).join("") : (words[0] ?? "PRG").slice(0, 3);
  return `${letters}${startDate?.slice(2, 4) ?? ""}`;
};

/**
 * YBFI-<programme><year>-<number>, such as YBFI-ECM26-014.
 * Programmes with the same letters and year share one count, so a code is never given twice.
 */
export async function nextParticipantCode(program: { title: string; start_date?: string | null }) {
  const prefix = `YBFI-${programmePrefix(program.title, program.start_date)}`;
  const counter = await (await col("counters")).findOneAndUpdate(
    { _id: prefix },
    { $inc: { count: 1 } },
    { upsert: true, returnDocument: "after" },
  );
  return `${prefix}-${String(counter!.count).padStart(3, "0")}`;
}
