"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { formatDay } from "@/lib/dates";
import type { ReadingNote, ReadingPlan } from "@/lib/readingPlans";

/** Everything the member wrote while following a plan. */
export const PlanNotes = ({ plan }: { plan: ReadingPlan }) => {
  const { data, isError } = useQuery({
    queryKey: ["reading-notes", plan.id],
    queryFn: () => unwrap(api.get<ReadingNote[]>(`reading_plans/${plan.id}/notes`)),
  });
  if (isError) return <p>We could not load your notes. Close this and try again.</p>;
  if (!data) return <p className="text-muted-foreground">Loading your notes...</p>;
  if (data.length === 0) return <p className="text-lg">You write a note each time you finish a day's reading. They are kept here.</p>;
  return (
    <ol className="min-w-0 divide-y border-y">
      {data.map((note) => (
        <li key={note.id} className="py-4">
          <p className="font-semibold text-muted-foreground">{formatDay(note.day)}</p>
          <p className="mt-1 whitespace-pre-wrap text-lg leading-relaxed [overflow-wrap:anywhere]">{note.text}</p>
        </li>
      ))}
    </ol>
  );
};
