"use client";

import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Flame } from "@/components/site/Flame";
import { useRefreshTracker } from "@/hooks/useTracker";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { pastSeasons, type Tracker } from "@/lib/habits";
import type { Season } from "@/lib/seasons";

/** The first thing a member sees when a new season has begun. */
export const SeasonLaunch = ({ season, tracker, today }: { season: Season; tracker: Tracker; today: string }) => {
  const refresh = useRefreshTracker();
  const last = pastSeasons(tracker, today)[0];
  const launch = useMutation({
    mutationFn: () => unwrap(api.post("tracker/season", { day: today, id: season.id })),
    onSuccess: async () => {
      await refresh();
      window.scrollTo({ top: 0 });
      toast.success(`Welcome to ${season.name}.`);
    },
    onError: (error) => toast.error(error.message),
  });
  return (
    <section aria-labelledby="new-season" className="relative overflow-hidden rounded-[2rem] bg-brand p-6 text-white sm:p-12">
      <Flame className="pointer-events-none absolute -bottom-16 -right-10 hidden h-[34rem] lg:block" />
      <div className="relative max-w-3xl">
        <p className="text-xl font-bold text-flame sm:text-2xl">A new season has begun</p>
        <h2 id="new-season" className="mt-3 text-[clamp(3rem,9vw,7.5rem)] font-extrabold leading-[0.95] tracking-tight [font-stretch:112%] [overflow-wrap:anywhere]">
          {season.name}
        </h2>
        <p className="mt-6 max-w-xl text-lg leading-relaxed sm:text-xl">
          Everyone starts again from zero today. {last && last.best > 0 ? `Your best streak last season was ${last.best} full ${last.best === 1 ? "day" : "days"}. It is kept, and now you can beat it.` : "Everything you recorded before is kept."}
        </p>
        <button
          type="button"
          disabled={launch.isPending}
          onClick={() => launch.mutate()}
          className="mt-10 min-h-16 rounded-full bg-flame px-10 text-xl font-bold text-flame-foreground transition-transform duration-300 hover:scale-105 disabled:opacity-60 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {launch.isPending ? "Launching..." : "Launch into the season"}
        </button>
      </div>
    </section>
  );
};
