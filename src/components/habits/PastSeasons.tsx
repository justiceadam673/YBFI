import { formatDayRange } from "@/lib/dates";
import { pastSeasons, type Tracker } from "@/lib/habits";

const days = (count: number) => `${count} full ${count === 1 ? "day" : "days"}`;

/** What a member did in each season that is over. */
export const PastSeasons = ({ tracker, today }: { tracker: Tracker; today: string }) => {
  const seasons = pastSeasons(tracker, today);
  if (seasons.length === 0) return null;
  return (
    <section className="mt-16" aria-labelledby="past-seasons">
      <h2 id="past-seasons" className="text-3xl font-extrabold sm:text-4xl">
        Past seasons
      </h2>
      <ol className="mt-6 divide-y border-y">
        {seasons.map((season) => (
          <li key={season.id} className="grid gap-x-8 gap-y-1 py-5 sm:grid-cols-[1fr_auto] sm:items-end">
            <div className="min-w-0">
              <h3 className="text-xl font-extrabold [overflow-wrap:anywhere] sm:text-2xl">{season.name}</h3>
              <p className="text-muted-foreground">{formatDayRange(season.from, season.to)}</p>
            </div>
            <p className="text-lg sm:text-right">
              <strong>Best streak: {days(season.best)}</strong>
              <br />
              {days(season.full)} in all
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
};
