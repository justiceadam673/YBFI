import { Check, X } from "lucide-react";
import { describeCount } from "@/lib/habits";
import type { HabitSpan, SpanKind } from "@/lib/patterns";
import { cn } from "@/lib/utils";

const isDone = (span: HabitSpan) => span.of > 0 && span.done === span.of;

const amount = (span: HabitSpan, kind: SpanKind) => {
  if (kind === "day" || (kind === "week" && span.every === "week")) return `${span.total} of ${describeCount(span.goal, span.unit)}${span.every === "week" ? " for the week" : ""}`;
  const unit = span.every === "day" ? ["day", "days"] : ["week", "weeks"];
  return span.of === 0 ? "Nothing to count yet" : `${span.done} of ${span.of} ${span.of === 1 ? unit[0] : unit[1]}, ${describeCount(span.total, span.unit)}`;
};

/** How full the bar is: towards the goal on one day, and towards every day kept over a longer time. */
const filled = (span: HabitSpan, kind: SpanKind) =>
  isDone(span) ? 1 : kind === "day" || span.every === "week" && kind === "week" ? Math.min(span.total / span.goal, 1) : span.of === 0 ? 0 : span.done / span.of;

/** What was done of each habit, and what was not. */
export const HabitSpans = ({ spans, kind, className }: { spans: HabitSpan[]; kind: SpanKind; className?: string }) => (
  <ul className={cn("grid gap-x-10 gap-y-4", className)}>
    {spans.map((span) => (
      <li key={span.key}>
        <div className="flex items-start justify-between gap-3">
          <span className="flex min-w-0 items-start gap-2 font-bold [overflow-wrap:anywhere]">
            {isDone(span) ? <Check className="mt-0.5 h-5 w-5 shrink-0 text-primary" strokeWidth={3} aria-label="Done" /> : <X className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-label="Not done" />}
            {span.name}
          </span>
          <span className="shrink-0 text-right text-sm tabular-nums sm:text-base">{amount(span, kind)}</span>
        </div>
        <div aria-hidden="true" className="mt-2 h-2.5 overflow-hidden rounded-full bg-secondary">
          <div className="h-full origin-left rounded-full bg-flame transition-transform duration-700" style={{ transform: `scaleX(${filled(span, kind)})` }} />
        </div>
      </li>
    ))}
  </ul>
);
