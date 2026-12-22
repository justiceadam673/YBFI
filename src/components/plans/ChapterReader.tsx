"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { planChapters, type ReadingPlan } from "@/lib/readingPlans";

interface ChapterReaderProps {
  plan: ReadingPlan;
  /** Position of the chapter in the plan. */
  index: number;
  onOpen: (index: number) => void;
  onRead: (index: number) => void;
}

const loadBook = async (id: string): Promise<string[][]> => {
  const response = await fetch(`/bible/${id}.json`);
  if (!response.ok) throw new Error("The chapter did not load");
  return response.json();
};

/** One chapter of the King James Bible, inside a dialog. */
export const ChapterReader = ({ plan, index, onOpen, onRead }: ChapterReaderProps) => {
  const { book, chapter } = planChapters(plan.scope ?? "whole", plan.books)[index];
  const page = useRef<HTMLDivElement>(null);
  const { data, isError, refetch } = useQuery({ queryKey: ["bible", book.id], queryFn: () => loadBook(book.id), staleTime: Infinity });
  const alreadyRead = index < plan.position;
  const [endReached, setEndReached] = useState<number | null>(null);
  const isAtEnd = endReached === index;

  const checkEnd = useCallback(() => {
    const element = page.current;
    if (data && element && element.scrollTop + element.clientHeight >= element.scrollHeight - 40) setEndReached(index);
  }, [data, index]);

  useEffect(() => {
    page.current?.scrollTo({ top: 0 });
    page.current?.focus({ preventScroll: true });
    // A short chapter can fit without scrolling.
    checkEnd();
  }, [checkEnd]);

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-3xl sm:text-4xl">
          {book.name} {chapter}
        </DialogTitle>
        <DialogDescription>King James Version</DialogDescription>
      </DialogHeader>
      <div
        ref={page}
        onScroll={checkEnd}
        tabIndex={0}
        role="region"
        aria-label={`${book.name} ${chapter}`}
        className="min-h-0 overflow-y-auto overscroll-contain rounded-2xl bg-card p-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring sm:p-8"
      >
        {isError ? (
          <div>
            <p className="text-lg">We could not load this chapter.</p>
            <Button className="mt-4" onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        ) : !data ? (
          <p className="text-lg text-muted-foreground">Loading the chapter...</p>
        ) : (
          <ol className="mx-auto max-w-2xl space-y-3 text-lg leading-relaxed sm:text-xl sm:leading-relaxed">
            {data[chapter - 1].map((verse, number) => (
              <li key={number} className="grid grid-cols-[2.25rem_1fr]">
                <span className="pt-1 text-sm font-bold tabular-nums text-primary">{number + 1}</span>
                <span>{verse}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
      <div className="flex items-center justify-between gap-3">
        <Button variant="secondary" size="lg" className="px-5" disabled={index === 0} onClick={() => onOpen(index - 1)}>
          <ChevronLeft /> Back
        </Button>
        <Button size="lg" className="min-w-0 flex-1 sm:flex-none" disabled={!data || (!alreadyRead && !isAtEnd)} onClick={() => (alreadyRead ? onOpen(index + 1) : onRead(index))}>
          {alreadyRead ? (index + 1 < plan.total ? "Next chapter" : "Close") : isAtEnd ? <><Check /> I have read it</> : "Read to the end"}
        </Button>
      </div>
    </>
  );
};
