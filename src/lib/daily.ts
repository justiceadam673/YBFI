import { daysBetween } from "@/lib/dates";

/** One item for each day, in order, starting again at the end. Everyone sees the same one. */
export const itemOfDay = <T>(items: readonly T[], day: string): T => items[((daysBetween("2026-12-22", day) % items.length) + items.length) % items.length];
