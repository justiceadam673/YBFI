import "server-only";
import { isCurrentDay } from "@/server/community";
import { col, newId, now, type Doc } from "@/server/db";
import { HttpError } from "@/server/http";
import type { Season } from "@/lib/seasons";

type SeasonDoc = Doc & Omit<Season, "id">;

const all = () => col<SeasonDoc>("corner_seasons");

/** Today somewhere on earth, or later. A season that is under way can't be moved from under the members. */
const isAhead = (day: string) => isCurrentDay(day) || Date.parse(day) > Date.now();

export const listSeasons = async (): Promise<Season[]> =>
  (await (await all()).find().sort({ start_day: 1 }).toArray()).map(({ _id, name, start_day }) => ({ id: _id, name, start_day }));

export const addSeason = async (name: string, start_day: string) => {
  if (!isAhead(start_day)) throw new HttpError(400, "Please choose today or a later day.");
  await (await all()).insertOne({ _id: newId(), name, start_day, created_at: now() }).catch((error) => {
    throw error?.code === 11000 ? new HttpError(409, "A season already begins on this day.") : error;
  });
};

export const removeSeason = async (id: string) => {
  const season = await (await all()).findOne({ _id: id });
  if (!season) throw new HttpError(404, "This season is no longer here.");
  if (!isAhead(season.start_day)) throw new HttpError(400, "This season has begun, so it stays.");
  await (await all()).deleteOne({ _id: id });
};
