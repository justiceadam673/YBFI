"use client";

import { MissedDay } from "@/components/corner/MissedDay";
import { formatDay } from "@/lib/dates";
import { dayToAnswerFor, waitingDay, type Tracker } from "@/lib/habits";

/** Stands in for today after a missed day: first the reason is asked for, then the member waits for the decision. */
export const ClosedDay = ({ tracker, today }: { tracker: Tracker; today: string }) => {
  const waiting = waitingDay(tracker, today);
  const missed = dayToAnswerFor(tracker, today);
  if (missed) return <MissedDay tracker={tracker} day={missed} />;
  if (!waiting) return null;
  return (
    <section aria-labelledby="closed-day" className="rounded-[2rem] bg-ink p-6 text-white sm:p-10">
      <h2 id="closed-day" className="text-3xl font-extrabold leading-tight sm:text-5xl">
        Your reason is with your leader.
      </h2>
      <p className="mt-4 max-w-2xl text-lg leading-relaxed" role="status">
        Today opens as soon as it is approved. Your streak is then restored or goes back to zero. The days you spend waiting don't count against you.
      </p>
      <div className="mt-8 max-w-2xl border-t border-white/25 pt-6">
        <p className="font-bold text-flame">What you wrote about {formatDay(waiting)}</p>
        <p className="mt-2 whitespace-pre-wrap text-lg leading-relaxed [overflow-wrap:anywhere]">{tracker.days[waiting].review}</p>
      </div>
    </section>
  );
};
