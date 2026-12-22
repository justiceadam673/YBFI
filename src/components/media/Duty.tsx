"use client";

import { type FormEvent, useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { LoadState, PersonPick, useTeam, useTeamList } from "@/components/media/shared";
import { ConfirmDialog } from "@/components/site/ConfirmDialog";
import { Rise } from "@/components/site/Rise";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDay, nigeriaDay } from "@/lib/dates";
import { CREW, type MediaService, SERVICE_CHECKS } from "@/lib/media";
import { cn } from "@/lib/utils";

/** Who does what at each service, and what must be ready. */
export const Duty = () => {
  const team = useTeam();
  const { items, isPending, isError, reload, add, change, remove } = useTeamList<MediaService>("media_services");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [removing, setRemoving] = useState<MediaService | null>(null);
  const [showPast, setShowPast] = useState(false);
  const today = nigeriaDay();

  const upcoming = items.filter((service) => service.date >= today);
  const past = items.filter((service) => service.date < today).reverse();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    add.mutate({ title, date }, { onSuccess: () => { setTitle(""); setDate(""); } });
  };

  if (isPending || isError) return <LoadState isError={isError} onRetry={reload} />;

  const card = (service: MediaService, index: number) => {
    const ready = SERVICE_CHECKS.filter((check) => service[`check_${check.key}`]).length;
    return (
      <Rise as="li" key={service.id} index={index} className="overflow-hidden rounded-3xl bg-card">
        <div className="flex items-start justify-between gap-4 bg-brand p-5 text-white sm:p-8">
          <div className="min-w-0">
            <p className="font-semibold text-flame">{service.date === today ? "Today" : formatDay(service.date)}</p>
            <h3 className="mt-1 text-3xl font-black leading-none tracking-tight [overflow-wrap:anywhere] md:text-5xl">{service.title}</h3>
          </div>
          <button
            type="button"
            aria-label={`Delete ${service.title}, ${formatDay(service.date)}`}
            onClick={() => setRemoving(service)}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15 hover:bg-white hover:text-brand focus-visible:outline focus-visible:outline-4 focus-visible:outline-flame"
          >
            <Trash2 className="h-5 w-5" />
          </button>
        </div>
        <div className="grid gap-8 p-5 sm:p-8 lg:grid-cols-2">
          <div>
            <h4 className="text-xl font-bold">On duty</h4>
            <dl className="mt-3 space-y-2">
              {CREW.map((job) => (
                <div key={job.key} className="grid grid-cols-[6.5rem_1fr] items-center gap-3">
                  <dt className="font-medium">{job.label}</dt>
                  <dd className="min-w-0">
                    <PersonPick
                      label={`${job.label} for ${service.title}`}
                      team={team}
                      value={service[`crew_${job.key}`]}
                      onChange={(id) => change.mutate({ id: service.id, [`crew_${job.key}`]: id })}
                    />
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <div>
            <div className="flex items-baseline justify-between gap-4">
              <h4 className="text-xl font-bold">Checklist</h4>
              <p className="tabular-nums text-muted-foreground">{ready} of {SERVICE_CHECKS.length} ready</p>
            </div>
            <div aria-hidden="true" className="mt-3 h-3 overflow-hidden rounded-full bg-secondary">
              <div className="h-full origin-left rounded-full bg-flame transition-transform duration-700 ease-out" style={{ transform: `scaleX(${ready / SERVICE_CHECKS.length})` }} />
            </div>
            <ul className="mt-3">
              {SERVICE_CHECKS.map((check) => {
                const field = `check_${check.key}` as const;
                const done = service[field];
                return (
                  <li key={check.key}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={done}
                      onClick={() => change.mutate({ id: service.id, [field]: !done })}
                      className="flex min-h-12 w-full items-center gap-3 rounded-xl px-2 text-left transition-colors hover:bg-secondary focus-visible:outline focus-visible:outline-4 focus-visible:outline-primary"
                    >
                      <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 transition-colors", done ? "border-flame bg-flame text-flame-foreground" : "border-input")}>
                        {done && <Check className="h-5 w-5" strokeWidth={3} />}
                      </span>
                      <span className={cn(done && "text-muted-foreground line-through")}>{check.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </Rise>
    );
  };

  return (
    <>
      <form onSubmit={submit} className="grid gap-4 rounded-3xl bg-secondary p-5 sm:p-6 md:grid-cols-[1fr_14rem_auto] md:items-end">
        <div className="space-y-2">
          <Label htmlFor="service-title">Service or event</Label>
          <Input id="service-title" required maxLength={200} placeholder="Sunday service" value={title} onChange={(event) => setTitle(event.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="service-date">Date</Label>
          <Input id="service-date" type="date" required value={date} onChange={(event) => setDate(event.target.value)} />
        </div>
        <Button type="submit" size="lg" disabled={add.isPending}>
          <Plus /> {add.isPending ? "Adding..." : "Add"}
        </Button>
      </form>

      {upcoming.length ? (
        <ul className="mt-6 space-y-6">{upcoming.map(card)}</ul>
      ) : (
        <p className="py-14 text-xl font-bold">No service is planned. Add the next one above to share out the work.</p>
      )}

      {past.length > 0 && (
        <div className="mt-10">
          <Button variant="outline" aria-expanded={showPast} onClick={() => setShowPast((current) => !current)}>
            {showPast ? "Hide past services" : `Show past services (${past.length})`}
          </Button>
          {showPast && <ul className="mt-6 space-y-6">{past.map(card)}</ul>}
        </div>
      )}

      <ConfirmDialog
        open={removing !== null}
        destructive
        busy={remove.isPending}
        title={`Delete "${removing?.title}"?`}
        description="Its duty list and checklist go too, for the whole team. You can't undo this."
        confirmLabel="Delete service"
        onConfirm={() => removing && remove.mutate(removing.id, { onSuccess: () => setRemoving(null) })}
        onClose={() => setRemoving(null)}
      />
    </>
  );
};
