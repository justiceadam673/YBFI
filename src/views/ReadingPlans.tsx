"use client";

import { useState } from "react";
import { BookOpen, BookPlus } from "lucide-react";
import { MissedDay } from "@/components/corner/MissedDay";
import { CommitmentForm } from "@/components/corner/CommitmentForm";
import { CornerFrame } from "@/components/corner/CornerFrame";
import { ChangePlan } from "@/components/plans/ChangePlan";
import { ChapterReader } from "@/components/plans/ChapterReader";
import { FinishToday } from "@/components/plans/FinishToday";
import { NewPlan } from "@/components/plans/NewPlan";
import { PlanNotes } from "@/components/plans/PlanNotes";
import { PlanPanel } from "@/components/plans/PlanPanel";
import { PlanSchedule } from "@/components/plans/PlanSchedule";
import { Rise } from "@/components/site/Rise";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useReadingPlans, useSaveProgress } from "@/hooks/useReadingPlans";
import { useToday } from "@/hooks/useToday";
import { useTracker } from "@/hooks/useTracker";
import type { SuggestedBook } from "@/data/suggestedBooks";
import { formatDay } from "@/lib/dates";
import { dayToAnswerFor, isCommitted, type Tracker } from "@/lib/habits";
import { finishesToday, hasOwnPlan, isActive, type PlanKind, type ReadingPlan } from "@/lib/readingPlans";

type OpenDialog =
  | { kind: "new"; plan: PlanKind; book?: SuggestedBook | null }
  | { kind: "schedule" | "change" | "notes"; id: string }
  | { kind: "read"; id: string; index: number }
  | { kind: "finish"; id: string; position: number };

const Reader = ({ plan, today, index, onOpen, onFinish }: { plan: ReadingPlan; today: string; index: number; onOpen: (index: number | null) => void; onFinish: (position: number) => void }) => {
  const save = useSaveProgress(plan, today);
  const open = (next: number) => onOpen(next < plan.total ? next : null);
  return (
    <ChapterReader
      plan={plan}
      index={index}
      onOpen={open}
      onRead={(read) => {
        if (finishesToday(plan, today, read + 1)) {
          onFinish(read + 1);
          return;
        }
        save.mutate({ position: read + 1 });
        open(read + 1);
      }}
    />
  );
};

interface ReadingPlansProps {
  serverDay: string;
  tracker: Tracker;
  plans: ReadingPlan[];
  /** A suggested book to start with. */
  book: SuggestedBook | null;
}

const PlanWithPages = ({ plan, today, onDialog }: { plan: ReadingPlan; today: string; onDialog: (dialog: OpenDialog) => void }) => {
  const save = useSaveProgress(plan, today);
  return (
    <PlanPanel
      plan={plan}
      today={today}
      onRead={(index) => onDialog({ kind: "read", id: plan.id, index })}
      onPage={(position) => (finishesToday(plan, today, position) ? onDialog({ kind: "finish", id: plan.id, position }) : save.mutate({ position }))}
      onNotes={() => onDialog({ kind: "notes", id: plan.id })}
      onSchedule={() => onDialog({ kind: "schedule", id: plan.id })}
      onChange={() => onDialog({ kind: "change", id: plan.id })}
    />
  );
};

const ReadingPlans = ({ serverDay, tracker: initialTracker, plans: initialPlans, book }: ReadingPlansProps) => {
  const today = useToday(serverDay);
  const { tracker } = useTracker(initialTracker);
  const plans = useReadingPlans(initialPlans);
  const committed = isCommitted(tracker, today);
  const missed = dayToAnswerFor(tracker, today);
  const active = plans.filter(isActive).sort((a, b) => Number(!a.challenge_id) - Number(!b.challenge_id) || a.kind.localeCompare(b.kind));
  const finished = plans.filter((plan) => plan.position >= plan.total);
  const stopped = plans.filter((plan) => plan.stopped_at);
  const has = (kind: PlanKind) => hasOwnPlan(plans, kind);
  const [dialog, setDialog] = useState<OpenDialog | null>(() => (book && committed && !missed && !has("book") ? { kind: "new", plan: "book", book } : null));
  const plan = dialog && dialog.kind !== "new" ? plans.find((item) => item.id === dialog.id) : undefined;

  return (
    <CornerFrame
      title="Reading plans"
      intro="Leaders are readers. One Bible plan and one book at a time, with the challenges your leaders set, every day, to the end."
      actions={
        committed && !missed && (!has("bible") || !has("book")) && (
          <div className="flex flex-wrap gap-3">
            {!has("bible") && (
              <Button size="lg" className="bg-flame text-flame-foreground hover:bg-flame" onClick={() => setDialog({ kind: "new", plan: "bible" })}>
                <BookOpen /> New Bible plan
              </Button>
            )}
            {!has("book") && (
              <Button size="lg" variant="outline" onClick={() => setDialog({ kind: "new", plan: "book" })}>
                <BookPlus /> New book plan
              </Button>
            )}
          </div>
        )
      }
    >
      {!committed ? (
        <CommitmentForm today={today} />
      ) : missed ? (
        <MissedDay tracker={tracker} day={missed} />
      ) : (
        <>
          {book && active.some((item) => item.kind === "book" && item.title !== book.title) && <p className="mb-6 rounded-2xl bg-sky p-5 text-lg font-semibold text-sky-foreground">Finish the book you are reading first. Then start {book.title}.</p>}
          {active.length === 0 && (
            <div className="max-w-3xl">
              <p className="text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">You are not reading anything.</p>
              <p className="mt-4 text-lg text-muted-foreground">Start a Bible plan and a book today. You choose the length, and you see what to read each day.</p>
            </div>
          )}
          <div className="space-y-6">
            {[...active, ...finished].map((item, index) => (
              <Rise key={item.id} index={index}>
                <PlanWithPages plan={item} today={today} onDialog={setDialog} />
              </Rise>
            ))}
          </div>
          {stopped.length > 0 && (
            <section className="mt-14" aria-labelledby="stopped-plans">
              <h2 id="stopped-plans" className="text-2xl font-extrabold">
                Not finished
              </h2>
              <ul className="mt-4 divide-y border-y">
                {stopped.map((item) => (
                  <li key={item.id} className="py-4">
                    <p className="text-lg font-bold [overflow-wrap:anywhere]">{item.title}</p>
                    <p className="text-muted-foreground [overflow-wrap:anywhere]">
                      Stopped on {formatDay(item.stopped_at!)} at {Math.floor((item.position / item.total) * 100)}%. {item.stop_reason}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <Dialog open={dialog?.kind === "new" || plan !== undefined} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent className={dialog?.kind === "read" ? "h-[92svh] max-w-4xl grid-rows-[auto_minmax(0,1fr)_auto] p-4 sm:p-6" : "max-w-2xl"}>
          {dialog?.kind === "new" && (
            <>
              <DialogHeader>
                <DialogTitle className="text-3xl">{dialog.plan === "bible" ? "New Bible plan" : "New book plan"}</DialogTitle>
                <DialogDescription>Choose with care. If you miss a day, the days that remain get more to read.</DialogDescription>
              </DialogHeader>
              <NewPlan kind={dialog.plan} today={today} book={dialog.book} onDone={() => setDialog(null)} />
            </>
          )}
          {plan && dialog?.kind === "read" && (
            <Reader
              plan={plan}
              today={today}
              index={dialog.index}
              onOpen={(index) => setDialog(index === null ? null : { ...dialog, index })}
              onFinish={(position) => setDialog({ kind: "finish", id: plan.id, position })}
            />
          )}
          {plan && dialog?.kind === "finish" && <FinishToday plan={plan} today={today} position={dialog.position} onDone={() => setDialog(null)} />}
          {plan && (dialog?.kind === "schedule" || dialog?.kind === "notes" || dialog?.kind === "change") && (
            <>
              <DialogHeader>
                <DialogTitle className="text-3xl">{{ schedule: "Every day", notes: "My notes", change: "Change this plan" }[dialog.kind]}</DialogTitle>
                <DialogDescription>{plan.title}</DialogDescription>
              </DialogHeader>
              {dialog.kind === "schedule" && <PlanSchedule plan={plan} today={today} />}
              {dialog.kind === "notes" && <PlanNotes plan={plan} />}
              {dialog.kind === "change" && <ChangePlan plan={plan} today={today} onDone={() => setDialog(null)} />}
            </>
          )}
        </DialogContent>
      </Dialog>
    </CornerFrame>
  );
};

export default ReadingPlans;
