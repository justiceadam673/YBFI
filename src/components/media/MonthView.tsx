"use client";

import { useState } from "react";
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, parseISO, startOfMonth, startOfWeek } from "date-fns";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { MediaService, MediaTask } from "@/lib/media";
import type { Program } from "@/lib/programs";
import { cn } from "@/lib/utils";

interface MonthViewProps {
  tasks: MediaTask[];
  services: MediaService[];
  programs: Program[];
  today: string;
  onOpen: (task: MediaTask) => void;
  onAdd: (due: string) => void;
}

type Entry = { key: string; title: string; colour: string; kind: string; task?: MediaTask };

/** Jobs, services and the ministry's programmes on one calendar. */
export const MonthView = ({ tasks, services, programs, today, onOpen, onAdd }: MonthViewProps) => {
  const [month, setMonth] = useState(() => startOfMonth(parseISO(today)));
  const [picked, setPicked] = useState(today);
  const days = eachDayOfInterval({
    start: startOfWeek(month, { weekStartsOn: 0 }),
    end: endOfWeek(endOfMonth(month), { weekStartsOn: 0 }),
  });

  const entriesOn = (day: string): Entry[] => [
    ...programs
      .filter((program) => program.start_date.slice(0, 10) <= day && day <= program.end_date.slice(0, 10))
      .map((program) => ({ key: `p-${program.id}`, title: program.title, colour: "bg-flame text-flame-foreground", kind: "Programme" })),
    ...services
      .filter((service) => service.date === day)
      .map((service) => ({ key: `s-${service.id}`, title: service.title, colour: "bg-sky text-sky-foreground", kind: "Service" })),
    ...tasks
      .filter((task) => task.due === day)
      .map((task) => ({ key: task.id, title: task.title, colour: task.stage === "posted" ? "bg-ink text-white" : "bg-brand text-white", kind: task.stage === "posted" ? "Job, posted" : "Job", task })),
  ];
  const pickedEntries = entriesOn(picked);

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
      <div className="min-w-0">
        <div className="flex items-center justify-between gap-4">
          <h3 aria-live="polite" className="text-3xl font-black tracking-tight md:text-5xl">{format(month, "MMMM yyyy")}</h3>
          <div className="flex gap-2">
            <Button variant="secondary" size="icon" aria-label="Previous month" onClick={() => setMonth((current) => addMonths(current, -1))}>
              <ChevronLeft />
            </Button>
            <Button variant="secondary" size="icon" aria-label="Next month" onClick={() => setMonth((current) => addMonths(current, 1))}>
              <ChevronRight />
            </Button>
          </div>
        </div>
        <div aria-hidden="true" className="mt-6 grid grid-cols-7 gap-1 text-center text-sm font-medium text-muted-foreground md:gap-2">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((name) => (
            <span key={name}>{name}</span>
          ))}
        </div>
        <ul className="mt-2 grid grid-cols-7 gap-1 md:gap-2">
          {days.map((date) => {
            const day = format(date, "yyyy-MM-dd");
            const entries = entriesOn(day);
            return (
              <li key={day}>
                <button
                  type="button"
                  aria-pressed={day === picked}
                  aria-label={`${format(date, "d MMMM")}, ${entries.length === 1 ? "1 item" : `${entries.length} items`}`}
                  onClick={() => setPicked(day)}
                  className={cn(
                    "flex h-16 w-full flex-col gap-1 overflow-hidden rounded-xl p-1.5 text-left transition-colors focus-visible:outline focus-visible:outline-4 focus-visible:outline-primary md:h-28 md:rounded-2xl md:p-2",
                    isSameMonth(date, month) ? "bg-card hover:bg-secondary" : "text-muted-foreground hover:bg-secondary",
                    day === picked && "ring-4 ring-primary"
                  )}
                >
                  <span className={cn("flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold", day === today && "bg-primary text-primary-foreground")}>
                    {format(date, "d")}
                  </span>
                  <span className="flex gap-1 md:hidden">
                    {entries.slice(0, 3).map((entry) => (
                      <span key={entry.key} className={cn("h-2 w-2 rounded-full", entry.colour)} />
                    ))}
                  </span>
                  <span className="hidden w-full space-y-1 md:block">
                    {entries.slice(0, 2).map((entry) => (
                      <span key={entry.key} className={cn("block truncate rounded-md px-2 py-0.5 text-xs font-semibold", entry.colour)}>
                        {entry.title}
                      </span>
                    ))}
                    {entries.length > 2 && <span className="block px-1 text-xs">{entries.length - 2} more</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <section aria-label="The chosen day" className="rounded-3xl bg-card p-5 sm:p-6">
        <h3 className="text-2xl font-extrabold leading-tight">{format(parseISO(picked), "EEEE d MMMM")}</h3>
        {pickedEntries.length ? (
          <ul className="mt-4 space-y-2">
            {pickedEntries.map((entry) => {
              const content = (
                <>
                  <span className="block text-sm">{entry.kind}</span>
                  <span className="block font-bold leading-snug [overflow-wrap:anywhere]">{entry.title}</span>
                </>
              );
              return (
                <li key={entry.key}>
                  {entry.task ? (
                    <button type="button" onClick={() => onOpen(entry.task!)} className={cn("w-full rounded-2xl p-4 text-left", entry.colour)}>
                      {content}
                    </button>
                  ) : (
                    <div className={cn("rounded-2xl p-4", entry.colour)}>{content}</div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-3 text-muted-foreground">Nothing planned.</p>
        )}
        <Button className="mt-5 w-full" onClick={() => onAdd(picked)}>
          <Plus /> Add a job for this day
        </Button>
      </section>
    </div>
  );
};
