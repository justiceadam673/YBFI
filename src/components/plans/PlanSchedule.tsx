"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { formatDay } from "@/lib/dates";
import { describeReading, planDays, type ReadingPlan } from "@/lib/readingPlans";

const STEP = 60;

/** The reading of every day that is left. */
export const PlanSchedule = ({ plan, today }: { plan: ReadingPlan; today: string }) => {
  const [shown, setShown] = useState(STEP);
  const days = planDays(plan, today);
  return (
    <div className="min-w-0">
      <ol className="divide-y border-y">
        {days.slice(0, shown).map(({ day, from, to }) => (
          <li key={day} className="grid grid-cols-[7.5rem_1fr] gap-4 py-3">
            <span className="font-semibold tabular-nums text-muted-foreground">{day === today ? "Today" : formatDay(day)}</span>
            <span className="font-bold">{to > from ? describeReading(plan, from, to) : "Day off"}</span>
          </li>
        ))}
      </ol>
      {shown < days.length && (
        <Button variant="secondary" className="mt-5" onClick={() => setShown(shown + STEP)}>
          Show more days
        </Button>
      )}
    </div>
  );
};
