"use client";

import { type FormEvent, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarPlus } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/site/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { formatDay } from "@/lib/dates";
import { seasonOn, type Season } from "@/lib/seasons";

/** Where the super admin plans the days on which every streak starts again. */
export const Seasons = ({ seasons, today }: { seasons: Season[]; today: string }) => {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [day, setDay] = useState("");
  const [asking, setAsking] = useState<{ kind: "start" } | { kind: "remove"; season: Season } | null>(null);
  const current = seasonOn(seasons, today);

  const change = useMutation({
    mutationFn: async (remove: Season | null) => {
      await unwrap(remove ? api.remove(`corner/seasons/${remove.id}`) : api.post("corner/seasons", { name, start_day: day }));
      // The super admin may be in the Corner too.
      await Promise.all(["corner-members", "tracker"].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
    },
    onSuccess: (_, removed) => {
      setAsking(null);
      if (removed) return void toast.success(`${removed.name} is removed.`);
      toast.success(day <= today ? `${name} has begun.` : `${name} begins on ${formatDay(day)}.`);
      setName("");
      setDay("");
    },
    onError: (error) => {
      setAsking(null);
      toast.error(error.message);
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    // A later date can still be removed. Today changes every billionaire's streak at once.
    if (day <= today) setAsking({ kind: "start" });
    else change.mutate(null);
  };

  return (
    <section aria-labelledby="corner-seasons" className="mt-16">
      <h2 id="corner-seasons" className="text-3xl font-extrabold sm:text-4xl">
        Seasons
      </h2>
      <p className="mt-2 max-w-2xl text-lg text-muted-foreground">On the day you choose, every billionaire's streak starts again from zero and they are invited to launch into the season. Their records and past streaks are kept.</p>
      <div className="mt-6 grid gap-8 lg:grid-cols-2 lg:gap-14">
        <form onSubmit={submit} className="space-y-5 self-start rounded-[2rem] bg-card p-6 sm:p-8">
          <div className="space-y-2">
            <Label htmlFor="season-name">Name of the season</Label>
            <Input id="season-name" required maxLength={80} placeholder="Season of Increase" value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="season-day">It begins on</Label>
            <Input id="season-day" type="date" required min={today} value={day} onChange={(event) => setDay(event.target.value)} />
          </div>
          <Button type="submit" size="lg" disabled={change.isPending}>
            <CalendarPlus /> Set this season
          </Button>
        </form>
        {seasons.length === 0 ? (
          <p className="text-lg">No season is set. Streaks go on without an end.</p>
        ) : (
          <ul className="divide-y self-start border-y">
            {[...seasons].reverse().map((season) => (
              <li key={season.id} className="flex items-center gap-4 py-4">
                <div className="min-w-0 flex-1">
                  <p className="text-xl font-extrabold [overflow-wrap:anywhere]">{season.name}</p>
                  <p className="text-muted-foreground">
                    {season.start_day > today ? "Begins" : "Began"} on {formatDay(season.start_day)}
                    {season === current && ". This is the season now."}
                  </p>
                </div>
                {season.start_day >= today && (
                  <Button variant="secondary" disabled={change.isPending} aria-label={`Remove ${season.name}`} onClick={() => setAsking({ kind: "remove", season })}>
                    Remove
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      <ConfirmDialog
        open={asking !== null}
        title={asking?.kind === "remove" ? `Remove ${asking.season.name}?` : `Start ${name} today?`}
        description={asking?.kind === "remove" ? "Streaks then go on as if this season had not been set." : "Every billionaire's streak starts again from zero now. You can still remove the season today."}
        confirmLabel={asking?.kind === "remove" ? "Remove the season" : "Start it today"}
        destructive={asking?.kind === "remove"}
        busy={change.isPending}
        onConfirm={() => asking && change.mutate(asking.kind === "remove" ? asking.season : null)}
        onClose={() => setAsking(null)}
      />
    </section>
  );
};
