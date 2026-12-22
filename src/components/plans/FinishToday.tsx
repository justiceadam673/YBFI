"use client";

import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useSaveProgress } from "@/hooks/useReadingPlans";
import { describeReading, LEAST_WORDS, MOST_WORDS, startOfDay, type ReadingPlan } from "@/lib/readingPlans";

/** Today's reading is only finished once the member has written what they learned. */
export const FinishToday = ({ plan, today, position, onDone }: { plan: ReadingPlan; today: string; position: number; onDone: () => void }) => {
  const save = useSaveProgress(plan, today);
  const [note, setNote] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({ position, note }, { onSuccess: onDone });
  };
  return (
    <form onSubmit={submit} className="min-w-0 space-y-5">
      <DialogHeader>
        <DialogTitle className="text-3xl">Finish today's reading</DialogTitle>
        <DialogDescription>{describeReading(plan, startOfDay(plan, today), position)}</DialogDescription>
      </DialogHeader>
      <label className="block font-bold">
        What did you learn, and what will you do about it today?
        <Textarea required minLength={LEAST_WORDS.note} maxLength={MOST_WORDS} rows={5} className="mt-3 font-normal" value={note} onChange={(event) => setNote(event.target.value)} />
        <span className="mt-2 block text-sm font-normal text-muted-foreground">Only you and the super admin can read this.</span>
      </label>
      <Button type="submit" size="lg" className="w-full" disabled={save.isPending}>
        {save.isPending ? "Saving..." : "Finish today's reading"}
      </Button>
    </form>
  );
};
