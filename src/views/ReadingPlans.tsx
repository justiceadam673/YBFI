"use client";

import { useState } from "react";
import { BookOpen, BookPlus } from "lucide-react";
import { ChangePlan } from "@/components/plans/ChangePlan";
import { ChapterReader } from "@/components/plans/ChapterReader";
import { NewPlan } from "@/components/plans/NewPlan";
import { PlanPanel } from "@/components/plans/PlanPanel";
import { PlanSchedule } from "@/components/plans/PlanSchedule";
import { PageFrame } from "@/components/site/PageFrame";
import { TransitionLink } from "@/components/site/PageTransition";
import { Rise } from "@/components/site/Rise";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useReadingPlans, useSaveProgress } from "@/hooks/useReadingPlans";
import { useToday } from "@/hooks/useToday";
import { planDays, type PlanKind, type ReadingPlan } from "@/lib/readingPlans";

type OpenDialog =
  | { kind: "new"; plan: PlanKind }
  | { kind: "schedule" | "change"; id: string }
  /** `until` is where today's reading ends, or the end of the plan for someone reading ahead. */
  | { kind: "read"; id: string; index: number; until: number };

const Reader = ({ plan, today, index, until, onOpen }: { plan: ReadingPlan; today: string; index: number; until: number; onOpen: (index: number | null) => void }) => {
  const save = useSaveProgress(plan, today);
  return (
    <ChapterReader
      plan={plan}
      index={index}
      onOpen={(next) => onOpen(next < plan.total ? next : null)}
      onRead={(read) => {
        save.mutate(read + 1);
        onOpen(read + 1 < until ? read + 1 : null);
      }}
    />
  );
};

const ReadingPlans = ({ serverDay, plans: initialPlans }: { serverDay: string; plans: ReadingPlan[] }) => {
  const today = useToday(serverDay);
  const plans = useReadingPlans(initialPlans);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const plan = dialog && dialog.kind !== "new" ? plans.find((item) => item.id === dialog.id) : undefined;
  const isFinished = (item: ReadingPlan) => item.position >= item.total;
  const ordered = [...plans.filter((item) => !isFinished(item)), ...plans.filter(isFinished)];

  const openReader = (item: ReadingPlan, index: number) => {
    const end = planDays(item, today)[0].to;
    setDialog({ kind: "read", id: item.id, index, until: index < end ? end : item.total });
  };

  return (
    <PageFrame
      title="Reading plans"
      intro="Read the Bible in a year, a month or any time you choose. Other books too."
      colour="bg-flame text-flame-foreground"
      actions={
        <div className="flex flex-wrap gap-3">
          <Button size="lg" className="bg-brand text-white hover:bg-brand" onClick={() => setDialog({ kind: "new", plan: "bible" })}>
            <BookOpen /> New Bible plan
          </Button>
          <Button size="lg" variant="outline" onClick={() => setDialog({ kind: "new", plan: "book" })}>
            <BookPlus /> New book plan
          </Button>
        </div>
      }
    >
      {ordered.length === 0 ? (
        <div className="max-w-3xl">
          <p className="text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">You have no plan yet.</p>
          <p className="mt-4 text-lg text-muted-foreground">
            Choose what to read and how long it should take. You then see what to read each day, and you can change the length at any time.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {ordered.map((item, index) => (
            <Rise key={item.id} index={index}>
              <PlanPanel
                plan={item}
                today={today}
                onRead={(chapter) => openReader(item, chapter)}
                onSchedule={() => setDialog({ kind: "schedule", id: item.id })}
                onChange={() => setDialog({ kind: "change", id: item.id })}
              />
            </Rise>
          ))}
        </div>
      )}
      <p className="mt-10 text-lg">
        What you read here also counts in{" "}
        <TransitionLink href="/billionaires-corner" label="Billionaire's Corner" className="font-bold text-primary underline underline-offset-4">
          Billionaire's Corner
        </TransitionLink>
        .
      </p>

      <Dialog open={dialog?.kind === "new" || plan !== undefined} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent className={dialog?.kind === "read" ? "h-[92svh] max-w-4xl grid-rows-[auto_minmax(0,1fr)_auto] p-4 sm:p-6" : "max-w-2xl"}>
          {dialog?.kind === "new" && (
            <>
              <DialogHeader>
                <DialogTitle className="text-3xl">{dialog.plan === "bible" ? "New Bible plan" : "New book plan"}</DialogTitle>
                <DialogDescription>If you miss a day, what is left is shared over the days that remain.</DialogDescription>
              </DialogHeader>
              <NewPlan kind={dialog.plan} today={today} onDone={() => setDialog(null)} />
            </>
          )}
          {plan && dialog?.kind === "read" && (
            <Reader
              plan={plan}
              today={today}
              index={dialog.index}
              until={dialog.until}
              onOpen={(index) => setDialog(index === null ? null : { ...dialog, index })}
            />
          )}
          {plan && dialog?.kind === "schedule" && (
            <>
              <DialogHeader>
                <DialogTitle className="text-3xl">Every day</DialogTitle>
                <DialogDescription>{plan.title}</DialogDescription>
              </DialogHeader>
              <PlanSchedule plan={plan} today={today} />
            </>
          )}
          {plan && dialog?.kind === "change" && (
            <>
              <DialogHeader>
                <DialogTitle className="text-3xl">Change this plan</DialogTitle>
                <DialogDescription>{plan.title}</DialogDescription>
              </DialogHeader>
              <ChangePlan plan={plan} today={today} onDone={() => setDialog(null)} />
            </>
          )}
        </DialogContent>
      </Dialog>
    </PageFrame>
  );
};

export default ReadingPlans;
