"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { addDays, formatDay, formatDayRange } from "@/lib/dates";
import { spanAround, type SpanKind } from "@/lib/patterns";

const KINDS: { kind: SpanKind; label: string }[] = [
  { kind: "day", label: "Day" },
  { kind: "week", label: "Week" },
  { kind: "month", label: "Month" },
];
const CURRENT: Record<SpanKind, string> = { day: "Today", week: "This week", month: "This month" };

/** A day, week or month that can be moved back and forth, never past today. */
export const useSpan = (today: string) => {
  const [kind, setKind] = useState<SpanKind>("day");
  const [chosen, setChosen] = useState<string | null>(null);
  const day = chosen ?? today;
  const { from, to } = spanAround(kind, day);
  return {
    kind, day, from, to, today,
    isCurrent: to >= today,
    choose: (next: SpanKind) => { setKind(next); setChosen(null); },
    back: () => setChosen(addDays(from, -1)),
    on: () => setChosen(addDays(to, 1) > today ? null : addDays(to, 1)),
  };
};

export const SpanPicker = ({ span }: { span: ReturnType<typeof useSpan> }) => (
  <div className="flex flex-wrap items-center justify-between gap-4">
    <div role="group" aria-label="How long" className="flex gap-2">
      {KINDS.map(({ kind, label }) => (
        <button
          key={kind}
          type="button"
          aria-pressed={span.kind === kind}
          onClick={() => span.choose(kind)}
          className="min-h-11 rounded-full bg-secondary px-5 font-semibold text-secondary-foreground transition-colors duration-300 aria-pressed:bg-ink aria-pressed:text-white dark:aria-pressed:bg-flame dark:aria-pressed:text-flame-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          {label}
        </button>
      ))}
    </div>
    <div className="flex items-center gap-3">
      <Button size="icon" variant="outline" aria-label={`The ${span.kind} before`} onClick={span.back}>
        <ChevronLeft />
      </Button>
      <p className="min-w-36 text-center text-lg font-bold" aria-live="polite">
        {span.isCurrent ? CURRENT[span.kind] : span.kind === "day" ? formatDay(span.day) : formatDayRange(span.from, span.to)}
      </p>
      <Button size="icon" variant="outline" aria-label={`The ${span.kind} after`} disabled={span.isCurrent} onClick={span.on}>
        <ChevronRight />
      </Button>
    </div>
  </div>
);
