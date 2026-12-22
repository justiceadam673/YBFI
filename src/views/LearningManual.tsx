"use client";

import { Check, Lock } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { CommitmentForm } from "@/components/corner/CommitmentForm";
import { CornerFrame } from "@/components/corner/CornerFrame";
import { TransitionLink } from "@/components/site/PageTransition";
import { Rise } from "@/components/site/Rise";
import { useToday } from "@/hooks/useToday";
import { useTracker } from "@/hooks/useTracker";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { isCommitted, type Tracker } from "@/lib/habits";
import { SUBJECTS, type ChapterLine } from "@/lib/manual";
import { cn } from "@/lib/utils";

const row = "grid grid-cols-[4rem_1fr_auto] items-center gap-4 rounded-[2rem] p-5 sm:grid-cols-[8rem_1fr_auto] sm:gap-8 sm:p-8";

const Line = ({ chapter, isNext }: { chapter: ChapterLine; isNext: boolean }) => (
  <>
    <span className="type-massive text-5xl tabular-nums sm:text-8xl">{chapter.number}</span>
    <span className="min-w-0">
      <span className="block text-xl font-extrabold leading-tight [overflow-wrap:anywhere] sm:text-3xl">{chapter.title}</span>
      <span className="mt-1 block sm:text-lg">
        {chapter.speaker && `${chapter.speaker}, `}
        {chapter.minutes} {chapter.minutes === 1 ? "minute" : "minutes"} to read
      </span>
      {isNext && <span className="mt-2 block font-bold">Read this one now</span>}
      {!chapter.open && <span className="mt-2 block">Opens when you have written your report on chapter {chapter.number - 1}</span>}
    </span>
    {chapter.reported ? (
      <span className="flex items-center gap-2 font-bold">
        <Check className="h-7 w-7" strokeWidth={3} aria-hidden="true" />
        <span className="sr-only sm:not-sr-only">Report written</span>
      </span>
    ) : chapter.open ? null : (
      <Lock className="h-6 w-6" aria-hidden="true" />
    )}
  </>
);

/** The chapters of one subject. They open one after another. */
const Chapters = ({ chapters }: { chapters: ChapterLine[] }) => {
  const next = chapters.find((chapter) => chapter.open && !chapter.reported);
  return (
    <ol className="mt-6 space-y-4">
      {chapters.map((chapter, index) => (
        <Rise as="li" key={chapter.id} index={index}>
          {chapter.open ? (
            <TransitionLink
              href={`/billionaires-corner/manual/${chapter.id}`}
              label={chapter.title}
              className={cn(
                row,
                "transition-transform duration-300 hover:scale-[1.01] focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-primary",
                chapter === next ? "bg-brand text-white" : "bg-flame text-flame-foreground"
              )}
            >
              <Line chapter={chapter} isNext={chapter === next} />
            </TransitionLink>
          ) : (
            <div className={cn(row, "bg-secondary text-secondary-foreground")}>
              <Line chapter={chapter} isNext={false} />
            </div>
          )}
        </Rise>
      ))}
    </ol>
  );
};

const LearningManual = ({ serverDay, tracker: initialTracker, chapters: initialChapters }: { serverDay: string; tracker: Tracker; chapters: ChapterLine[] }) => {
  const today = useToday(serverDay);
  const { tracker } = useTracker(initialTracker);
  const { data: chapters } = useQuery({ queryKey: ["manual"], queryFn: () => unwrap(api.get<ChapterLine[]>("manual")), initialData: initialChapters });
  const done = chapters.filter((chapter) => chapter.reported).length;
  const subjects = SUBJECTS.map((name) => ({ name, chapters: chapters.filter((chapter) => chapter.subject === name) })).filter((subject) => subject.chapters.length > 0);
  return (
    <CornerFrame title="Billionaire's Corner" intro="The learning manual, made from the teachings. Read a chapter, listen to it, then write what you learned and what you will do.">
      {!isCommitted(tracker, today) ? (
        <CommitmentForm today={today} />
      ) : chapters.length === 0 ? (
        <p className="max-w-2xl text-3xl font-extrabold leading-tight sm:text-5xl">The first chapter is being prepared.</p>
      ) : (
        <>
          <p className="text-3xl font-extrabold sm:text-4xl">
            {done === chapters.length ? "You have finished every chapter." : `${done} of ${chapters.length} ${chapters.length === 1 ? "chapter" : "chapters"} finished`}
          </p>
          {subjects.map((subject) => (
            <section key={subject.name} className="mt-14" aria-labelledby={`subject-${subject.name}`}>
              <h2 id={`subject-${subject.name}`} className="text-4xl font-extrabold tracking-tight sm:text-6xl">
                {subject.name}
              </h2>
              <Chapters chapters={subject.chapters} />
            </section>
          ))}
        </>
      )}
    </CornerFrame>
  );
};

export default LearningManual;
