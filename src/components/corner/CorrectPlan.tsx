"use client";

import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ReadingPlan } from "@/lib/readingPlans";

export type PlanChanges = Pick<ReadingPlan, "title" | "total" | "position" | "end_day" | "read_at"> & { stopped: boolean };

interface CorrectPlanProps {
  plan: ReadingPlan;
  saving: boolean;
  onSave: (changes: PlanChanges) => void;
  onDelete: () => void;
}

/** Every part of a member's plan, open to correction. */
export const CorrectPlan = ({ plan, saving, onSave, onDelete }: CorrectPlanProps) => {
  const book = plan.kind === "book";
  const [title, setTitle] = useState(plan.title);
  const [total, setTotal] = useState(String(plan.total));
  const [position, setPosition] = useState(String(plan.position));
  const [end, setEnd] = useState(plan.end_day);
  const [readAt, setReadAt] = useState(plan.read_at ?? "");
  const [stopped, setStopped] = useState(plan.stopped_at !== null);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave({ title, total: Number(total), position: Number(position), end_day: end, read_at: readAt || null, stopped });
  };
  return (
    <form onSubmit={submit} className="min-w-0 space-y-5">
      <div className="space-y-2">
        <Label htmlFor="correct-title">Title</Label>
        <Input id="correct-title" required maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="correct-position">{book ? "Read up to page" : `Chapters read, of ${plan.total}`}</Label>
          <Input id="correct-position" type="number" inputMode="numeric" required min={0} max={Number(total) || undefined} value={position} onChange={(event) => setPosition(event.target.value)} />
        </div>
        {book && (
          <div className="space-y-2">
            <Label htmlFor="correct-total">Pages in the book</Label>
            <Input id="correct-total" type="number" inputMode="numeric" required min={1} max={5000} value={total} onChange={(event) => setTotal(event.target.value)} />
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor="correct-end">Finish by</Label>
          <Input id="correct-end" type="date" required value={end} onChange={(event) => setEnd(event.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="correct-time">Read every day at</Label>
          <Input id="correct-time" type="time" value={readAt} onChange={(event) => setReadAt(event.target.value)} />
        </div>
      </div>
      <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-card p-4 font-semibold">
        <input type="checkbox" className="h-5 w-5 shrink-0 accent-[hsl(234_86%_45%)]" checked={stopped} onChange={(event) => setStopped(event.target.checked)} />
        This plan is stopped
      </label>
      <Button type="submit" size="lg" className="w-full" disabled={saving}>
        {saving ? "Saving..." : "Save the plan"}
      </Button>
      {!plan.challenge_id && (
        <Button type="button" variant="secondary" disabled={saving} onClick={onDelete}>
          Delete this plan
        </Button>
      )}
    </form>
  );
};
