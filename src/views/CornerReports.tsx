"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { CornerFrame } from "@/components/corner/CornerFrame";
import { HabitSpans } from "@/components/corner/HabitSpans";
import { SpanPicker, useSpan } from "@/components/corner/SpanPicker";
import { CountFilters } from "@/components/site/AdminPage";
import { TransitionLink } from "@/components/site/PageTransition";
import { PersonPhoto } from "@/components/site/PersonPhoto";
import { Button } from "@/components/ui/button";
import { useToday } from "@/hooks/useToday";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { CORE_HABITS } from "@/lib/habits";
import { spanShare, type ReportLine, type SpanKind } from "@/lib/patterns";

type Filter = "all" | "full" | "part" | "none";
type Line = ReportLine & { share: number | null };

/** The habits everyone has, and how much of each the Corner kept together. */
const Together = ({ lines }: { lines: Line[] }) => {
  const kept = CORE_HABITS.filter((habit) => habit.every === "day")
    .map(({ key, name }) => {
      const spans = lines.flatMap((line) => line.spans.filter((span) => span.key === key));
      const of = spans.reduce((sum, span) => sum + span.of, 0);
      return { key, name, share: of === 0 ? 0 : spans.reduce((sum, span) => sum + span.done, 0) / of };
    })
    .sort((a, b) => a.share - b.share);
  return (
    <section aria-labelledby="report-together" className="my-10 rounded-[2rem] bg-ink p-6 text-white sm:p-10">
      <h2 id="report-together" className="text-3xl font-extrabold sm:text-4xl">
        Everyone together
      </h2>
      <p className="mt-2 text-lg">The habit that needs the most help is first.</p>
      <ol className="mt-6 grid gap-x-10 gap-y-5 sm:grid-cols-2 lg:grid-cols-5">
        {kept.map(({ key, name, share }) => (
          <li key={key}>
            <p className="text-4xl font-extrabold tabular-nums [font-stretch:115%]">{Math.round(share * 100)}%</p>
            <p className="mt-1 font-bold">{name}</p>
            <div aria-hidden="true" className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/20">
              <div className="h-full origin-left rounded-full bg-flame transition-transform duration-700" style={{ transform: `scaleX(${share})` }} />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
};

const PersonLine = ({ line, kind }: { line: Line; kind: SpanKind }) => (
  <li className="rounded-[2rem] border bg-card p-6 text-card-foreground sm:p-8">
    <div className="flex items-start gap-4">
      <PersonPhoto name={line.name} photo={line.photo} />
      <div className="min-w-0 flex-1">
        <h3 className="text-xl font-extrabold [overflow-wrap:anywhere]">{line.name}</h3>
        <p className="text-muted-foreground">
          {line.signed ? `${line.full_days} full ${line.full_days === 1 ? "day" : "days"} in a row` : "Has not signed for this year"}
        </p>
      </div>
      {line.share !== null && <p className="text-4xl font-extrabold tabular-nums [font-stretch:115%]">{Math.round(line.share * 100)}%</p>}
    </div>
    {line.share === null ? <p className="mt-5">Nothing to count for this time.</p> : <HabitSpans spans={line.spans} kind={kind} className="mt-6" />}
    <div className="mt-6 border-t pt-4">
      {line.struggles.length > 0 && (
        <p className="[overflow-wrap:anywhere]">
          <strong>Struggles with:</strong> {line.struggles.join(", ")}
        </p>
      )}
      <TransitionLink href={`/billionaires-corner/members/${line.id}`} label={line.name} aria-label={`Open the report of ${line.name}`} className="mt-1 inline-flex min-h-11 items-center gap-1 font-semibold underline underline-offset-4">
        See the suggestions <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </TransitionLink>
    </div>
  </li>
);

/** What every billionaire did and did not do, for the Corner's leaders. */
const CornerReports = ({ serverDay }: { serverDay: string }) => {
  const today = useToday(serverDay);
  const span = useSpan(today);
  const [filter, setFilter] = useState<Filter>("all");
  const { data, isError, refetch, isPlaceholderData } = useQuery({
    queryKey: ["corner-members", "report", today, span.kind, span.from],
    queryFn: () => unwrap(api.get<ReportLine[]>(`corner/report?today=${today}&day=${span.day}&span=${span.kind}`)),
    placeholderData: keepPreviousData,
  });
  const lines = (data ?? []).map((line): Line => ({ ...line, share: spanShare(line.spans) })).sort((a, b) => (b.share ?? -1) - (a.share ?? -1) || a.name.localeCompare(b.name));
  const recorded = (line: Line) => line.spans.some((item) => item.every === "day" && item.total > 0);
  const lists: Record<Filter, Line[]> = {
    all: lines,
    full: lines.filter((line) => line.share === 1),
    part: lines.filter((line) => line.share !== null && line.share < 1 && recorded(line)),
    none: lines.filter((line) => line.share !== null && line.share < 1 && !recorded(line)),
  };
  return (
    <CornerFrame title="Reports" intro="See what every billionaire did and did not do, by day, week or month, and what each one struggles with.">
      <SpanPicker span={span} />
      {isError ? (
        <div className="mt-10">
          <p className="text-lg">We could not load the reports.</p>
          <Button className="mt-4" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      ) : !data ? (
        <p className="mt-10 text-lg text-muted-foreground">Loading the reports...</p>
      ) : (
        <div aria-busy={isPlaceholderData} className={isPlaceholderData ? "opacity-60" : undefined}>
          <Together lines={lines} />
          <CountFilters
            label="Show billionaires"
            value={filter}
            onChange={setFilter}
            items={[
              { key: "all", label: "Everyone", count: lists.all.length },
              { key: "full", label: "Did everything", count: lists.full.length },
              { key: "part", label: "Did a part", count: lists.part.length },
              { key: "none", label: "Recorded nothing", count: lists.none.length },
            ]}
          />
          {lists[filter].length === 0 && <p className="py-14 text-2xl font-bold">Nobody is in this list.</p>}
          <ul className="mt-6 grid items-start gap-4 lg:grid-cols-2">
            {lists[filter].map((line) => (
              <PersonLine key={line.id} line={line} kind={span.kind} />
            ))}
          </ul>
        </div>
      )}
    </CornerFrame>
  );
};

export default CornerReports;
