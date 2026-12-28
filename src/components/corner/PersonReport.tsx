"use client";

import { DayPattern } from "@/components/corner/DayPattern";
import { HabitSpans } from "@/components/corner/HabitSpans";
import { SpanPicker, useSpan } from "@/components/corner/SpanPicker";
import type { Tracker } from "@/lib/habits";
import { habitSpans, spanShare, studyPattern } from "@/lib/patterns";

interface PersonReportProps {
  tracker: Tracker;
  today: string;
  /** Left out when people read their own report. */
  name?: string;
}

const title = "text-3xl font-extrabold sm:text-4xl";

/** One billionaire's day, week or month, what they struggle with, and a day that would fit them. */
export const PersonReport = ({ tracker, today, name }: PersonReportProps) => {
  const span = useSpan(today);
  const spans = habitSpans(tracker, span.from, span.to, today);
  const share = spanShare(spans);
  const report = studyPattern(tracker, today);
  return (
    <div className="space-y-16">
      <section aria-labelledby="report-progress">
        <h2 id="report-progress" className={title}>
          {name ? "Progress" : "What you have done"}
        </h2>
        <div className="mt-6">
          <SpanPicker span={span} />
        </div>
        {share === null ? (
          <p className="mt-8 text-lg">Nothing to count here yet. {name ? "They" : "You"} had not signed, or the first day is not over.</p>
        ) : (
          <div className="mt-8 grid gap-8 lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-16">
            <p>
              <span className="type-massive block text-[clamp(5rem,12vw,9rem)] tabular-nums">{Math.round(share * 100)}%</span>
              <span className="mt-2 block text-xl font-bold">of the daily habits</span>
            </p>
            <HabitSpans spans={spans} kind={span.kind} className="content-start md:grid-cols-2" />
          </div>
        )}
      </section>

      <section aria-labelledby="report-suggestions" className="rounded-[2rem] bg-ink p-6 text-white sm:p-10">
        <h2 id="report-suggestions" className={title}>
          {name ? `What to suggest to ${name}` : "What will help you"}
        </h2>
        <p className="mt-2 max-w-2xl text-lg">
          {report.learning
            ? `The site learns from each day that is recorded. After three days it shows here what ${name ? "they struggle" : "you struggle"} with, and what to do about it.`
            : "This comes from the record of the last four weeks, and it is worked out again every day."}
        </p>
        {!report.learning &&
          (report.suggestions.length === 0 ? (
            <p className="mt-6 border-t border-white/25 pt-6 text-xl font-bold">Nothing stands out as a struggle. Keep the same pattern.</p>
          ) : (
            <ol className="mt-6 divide-y divide-white/25 border-t border-white/25">
              {report.suggestions.map((item) => (
                <li key={item.key} className="grid gap-x-10 gap-y-2 pt-6 [&:not(:last-child)]:pb-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                  <div>
                    <h3 className="text-xl font-extrabold text-flame [overflow-wrap:anywhere]">{item.name}</h3>
                    <p>{item.seen}</p>
                    {item.key === report.focus && <p className="mt-2 font-bold">Begin with this one. It cost the most days.</p>}
                  </div>
                  <p className="text-lg leading-relaxed">{item.advice}</p>
                </li>
              ))}
            </ol>
          ))}
      </section>

      <section aria-labelledby="report-pattern">
        <h2 id="report-pattern" className={title}>
          {name ? `A day that fits ${name}` : "Your pattern for today"}
        </h2>
        <p className="mb-6 mt-2 max-w-2xl text-lg text-muted-foreground">
          {report.learning ? "This is a good day to begin with. It changes as the site learns." : "Follow it from morning to evening and the day is full. Every goal stays as it is."}
        </p>
        <DayPattern report={report} tracker={tracker} today={today} />
      </section>
    </div>
  );
};
