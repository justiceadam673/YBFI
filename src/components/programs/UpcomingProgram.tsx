"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCalmMotion } from "@/hooks/useCalmMotion";
import { useNow } from "@/hooks/useNow";
import { formatDayRange, formatMoment, momentParts } from "@/lib/dates";
import type { Program } from "@/lib/programs";

const EASE = [0.16, 1, 0.3, 1] as const;

const Countdown = ({ until }: { until: string }) => {
  const reducedMotion = useCalmMotion();
  const seconds = Math.max(Math.ceil((Date.parse(until) - useNow()) / 1000), 0);
  const units = [
    { label: "days", value: Math.floor(seconds / 86_400) },
    { label: "hours", value: Math.floor(seconds / 3600) % 24 },
    { label: "minutes", value: Math.floor(seconds / 60) % 60 },
    { label: "seconds", value: seconds % 60 },
  ];
  // Screen readers get the opening date in words, not a number that changes every second.
  return (
    <div aria-hidden="true" className="grid grid-cols-4 gap-2 sm:gap-3">
      {units.map(({ label, value }) => (
        <div key={label} className="min-w-0 rounded-2xl bg-white/10 px-1 py-4 text-center">
          <span className="type-massive relative block h-[1em] overflow-hidden text-[clamp(1.75rem,8vw,3.5rem)] leading-none tabular-nums text-flame">
            <AnimatePresence initial={false}>
              <motion.span
                key={value}
                className="absolute inset-0"
                initial={reducedMotion ? false : { y: "-100%" }}
                animate={{ y: 0 }}
                exit={reducedMotion ? { opacity: 0, transition: { duration: 0 } } : { y: "100%" }}
                transition={{ duration: 0.5, ease: EASE }}
              >
                {String(value).padStart(2, "0")}
              </motion.span>
            </AnimatePresence>
          </span>
          <span className="mt-2 block text-xs font-semibold sm:text-sm">{label}</span>
        </div>
      ))}
    </div>
  );
};

/** A programme on the schedule: people can see it, but registration has not opened yet. */
export const UpcomingProgram = ({ program, opensAt }: { program: Program; opensAt: string }) => {
  const reducedMotion = useCalmMotion();
  const opens = momentParts(opensAt);
  return (
    <motion.li
      initial={reducedMotion ? false : { opacity: 0, y: 90 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.9, ease: EASE }}
      className="overflow-hidden rounded-[2rem] bg-ink text-white dark:bg-card md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
    >
      <div className="flex flex-col justify-between gap-6 bg-flame p-6 text-flame-foreground sm:p-10">
        <p className="text-lg font-bold">Registration opens</p>
        <p>
          <span className="type-massive block text-[clamp(6rem,16vw,12rem)] leading-[0.8] tabular-nums">{opens.day}</span>
          <span className="mt-4 block text-3xl font-black leading-tight md:text-4xl">
            {opens.month} {opens.year}
          </span>
          <span className="mt-1 block text-lg font-semibold">{opens.time}, Nigerian time</span>
        </p>
      </div>
      <div className="flex min-w-0 flex-col p-6 sm:p-10">
        <h3 className="text-[clamp(2rem,4.5vw,3.5rem)] font-black leading-[0.95] tracking-tight [font-stretch:110%] [overflow-wrap:anywhere]">
          {program.title}
        </h3>
        <p className="mt-4 text-lg font-semibold">
          {[formatDayRange(program.start_date, program.end_date), program.location].filter(Boolean).join(" · ")}
        </p>
        {program.description && (
          <p className="mt-4 max-w-prose whitespace-pre-wrap text-lg text-white/85 [overflow-wrap:anywhere]">{program.description}</p>
        )}
        <div className="mt-auto pt-8">
          <p className="sr-only">Registration opens on {formatMoment(opensAt)}, Nigerian time.</p>
          <Countdown until={opensAt} />
        </div>
      </div>
    </motion.li>
  );
};
