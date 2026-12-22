"use client";

import { type FormEvent, useState } from "react";
import { motion } from "motion/react";
import { Check, CalendarDays, SlidersHorizontal } from "lucide-react";
import { useCalmMotion } from "@/hooks/useCalmMotion";
import { useSaveProgress } from "@/hooks/useReadingPlans";
import { daysBetween, formatDay } from "@/lib/dates";
import { describeReading, planChapters, planDays, planStatus, type ReadingPlan } from "@/lib/readingPlans";
import { cn } from "@/lib/utils";

const button =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 font-bold transition-transform duration-300 hover:scale-105 disabled:opacity-60 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-current";

interface PlanPanelProps {
  plan: ReadingPlan;
  today: string;
  onRead: (index: number) => void;
  onSchedule: () => void;
  onChange: () => void;
}

const PageForm = ({ plan, onSave }: { plan: ReadingPlan; onSave: (page: number) => void }) => {
  const [page, setPage] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (page === "") return;
    onSave(Number(page));
    setPage("");
  };
  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <label className="font-semibold">
        <span className="mb-2 block">I have read up to page</span>
        <input
          type="number"
          inputMode="numeric"
          required
          min={0}
          max={plan.total}
          value={page}
          placeholder={String(plan.position)}
          onChange={(event) => setPage(event.target.value)}
          className="h-12 w-32 rounded-full border-2 border-current bg-transparent px-5 text-lg font-bold placeholder:text-current placeholder:opacity-60 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-current"
        />
      </label>
      <button type="submit" className={cn(button, "border-2 border-current")}>
        Save
      </button>
    </form>
  );
};

/** One plan: today's reading, how far it is, and its settings. */
export const PlanPanel = ({ plan, today, onRead, onSchedule, onChange }: PlanPanelProps) => {
  const reducedMotion = useCalmMotion();
  const save = useSaveProgress(plan, today);
  const days = planDays(plan, today);
  const reading = days[0];
  const status = planStatus(plan, today, reading);
  const bible = plan.kind === "bible";
  const share = plan.position / plan.total;
  const daysLeft = daysBetween(today, plan.end_day) + 1;
  const upcoming = days.find((item) => item.day > today && item.to > plan.position);
  const action = cn(button, bible ? "bg-flame text-flame-foreground" : "bg-brand text-white");

  const headline = {
    waiting: `Starts on ${formatDay(plan.anchor.day)}`,
    reading: describeReading(plan, reading.from, reading.to),
    late: describeReading(plan, reading.from, reading.to),
    rest: "Nothing to read today",
    "done-today": "Finished for today",
    finished: "You finished it",
  }[status];

  return (
    <article className={cn("overflow-hidden rounded-[2rem]", bible ? "bg-brand text-white" : "bg-sky text-sky-foreground")}>
      <div className="grid gap-10 p-6 sm:p-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] lg:gap-16">
        <div className="min-w-0">
          <h2 className="text-xl font-bold [overflow-wrap:anywhere]">
            {plan.title}
            {plan.author && <span className="block text-base font-medium">{plan.author}</span>}
          </h2>
          <p className="mt-6 font-semibold">{status === "reading" || status === "late" ? "Today" : " "}</p>
          <p className="text-[clamp(2rem,5vw,4.25rem)] font-extrabold leading-[1.02] tracking-tight [font-stretch:115%]">{headline}</p>
          {status === "late" && <p className="mt-4 max-w-lg text-lg">The finish date has passed. Carry on, or give the plan more time.</p>}
          {upcoming && (
            <p className="mt-4 text-lg">
              {status === "waiting" ? "First" : "Next"}: {describeReading(plan, Math.max(upcoming.from, plan.position), upcoming.to)}
            </p>
          )}

          {bible && (status === "reading" || status === "late" || status === "done-today") && (
            <ul className="mt-8 flex flex-wrap gap-2">
              {planChapters(plan.scope ?? "whole", plan.books)
                .slice(reading.from, reading.to)
                .map(({ book, chapter }, offset) => {
                  const index = reading.from + offset;
                  const done = index < plan.position;
                  const name = `${book.name} ${chapter}`;
                  return (
                    <li key={index} className={cn("flex items-center rounded-full transition-colors duration-500", done ? "bg-flame text-flame-foreground" : "bg-white text-brand")}>
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={done}
                        aria-label={`I have read ${name}`}
                        onClick={() => save.mutate(done ? index : index + 1)}
                        className="flex h-12 w-12 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-4 focus-visible:outline-white"
                      >
                        <span className={cn("flex h-6 w-6 items-center justify-center rounded-full border-2 border-current", done && "bg-flame-foreground text-flame")}>
                          {done && <Check className="h-4 w-4" strokeWidth={3} />}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRead(index)}
                        aria-label={`Open ${name}`}
                        className="h-12 rounded-full pr-5 font-bold underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-4 focus-visible:outline-white"
                      >
                        {name}
                      </button>
                    </li>
                  );
                })}
            </ul>
          )}

          <div className="mt-8 flex flex-wrap items-end gap-3">
            {bible && (status === "reading" || status === "late") && (
              <button type="button" className={action} onClick={() => onRead(plan.position)}>
                {plan.position > reading.from ? "Continue reading" : "Read now"}
              </button>
            )}
            {bible && (status === "done-today" || status === "rest") && (
              <button type="button" className={action} onClick={() => onRead(plan.position)}>
                Read ahead
              </button>
            )}
            {!bible && (status === "reading" || status === "late") && (
              <button type="button" className={action} disabled={save.isPending} onClick={() => save.mutate(reading.to)}>
                <Check className="h-5 w-5" /> I have read to page {reading.to}
              </button>
            )}
            {!bible && status !== "waiting" && status !== "finished" && <PageForm plan={plan} onSave={(page) => save.mutate(page)} />}
          </div>
        </div>

        <div className="flex flex-col justify-between gap-8">
          <div>
            <p className="type-massive text-[clamp(4.5rem,12vw,8rem)] tabular-nums">{Math.floor(share * 100)}%</p>
            <p className="mt-4 text-lg font-semibold">
              {plan.position} of {plan.total} {bible ? "chapters" : "pages"}
            </p>
            {status !== "finished" && (
              <p className="mt-1">
                Finish by {formatDay(plan.end_day)}
                {daysLeft > 0 && status !== "waiting" && `, ${daysLeft === 1 ? "today" : `${daysLeft} days left`}`}
              </p>
            )}
          </div>
          <div className="-ml-3 flex flex-wrap gap-1">
            {status !== "finished" && (
              <button type="button" onClick={onSchedule} className={cn(button, "px-3 underline underline-offset-4")}>
                <CalendarDays className="h-5 w-5" /> See every day
              </button>
            )}
            <button type="button" onClick={onChange} className={cn(button, "px-3 underline underline-offset-4")}>
              <SlidersHorizontal className="h-5 w-5" /> Change plan
            </button>
          </div>
        </div>
      </div>
      <div className={cn("h-4", bible ? "bg-white/20" : "bg-white/60")}>
        <motion.div
          className="h-full origin-left bg-flame"
          initial={reducedMotion ? false : { scaleX: 0 }}
          animate={{ scaleX: share }}
          transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
        />
      </div>
    </article>
  );
};
