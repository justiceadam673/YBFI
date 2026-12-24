import { addDays } from "@/lib/dates";

/** A new start for every member's streak. It lasts until the next one. */
export interface Season {
  id: string;
  name: string;
  start_day: string;
}

/** The season a day is in. The seasons are in order. */
export const seasonOn = (seasons: readonly Season[] = [], day: string) => seasons.findLast((season) => season.start_day <= day) ?? null;

export const nextSeason = (seasons: readonly Season[] = [], day: string) => seasons.find((season) => season.start_day > day) ?? null;

/** The day before the season after this one, or null when none is planned. */
export const lastDayOfSeason = (seasons: readonly Season[] | undefined, day: string) => {
  const next = nextSeason(seasons, day);
  return next && addDays(next.start_day, -1);
};
