"use client";

import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Commitment } from "@/lib/habits";

interface CorrectCommitmentProps {
  commitment: Commitment;
  /** Only the super admin sees why they want it. */
  withReason: boolean;
  saving: boolean;
  onSave: (commitment: Pick<Commitment, "name" | "goal_usd"> & { why?: string }) => void;
  onSignAgain: () => void;
}

export const CorrectCommitment = ({ commitment, withReason, saving, onSave, onSignAgain }: CorrectCommitmentProps) => {
  const [name, setName] = useState(commitment.name);
  const [goal, setGoal] = useState(String(commitment.goal_usd));
  const [why, setWhy] = useState(commitment.why);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave({ name, goal_usd: Number(goal), ...(withReason ? { why } : {}) });
  };
  return (
    <form onSubmit={submit} className="min-w-0 space-y-5">
      <div className="space-y-2">
        <Label htmlFor="correct-goal">Goal in dollars</Label>
        <Input id="correct-goal" type="number" inputMode="numeric" required min={1} max={1_000_000_000_000} value={goal} onChange={(event) => setGoal(event.target.value)} />
      </div>
      {withReason && (
        <div className="space-y-2">
          <Label htmlFor="correct-why">What they will do for God and for people with it</Label>
          <Textarea id="correct-why" required maxLength={1000} rows={4} value={why} onChange={(event) => setWhy(event.target.value)} />
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor="correct-name">Signed as</Label>
        <Input id="correct-name" required maxLength={200} value={name} onChange={(event) => setName(event.target.value)} />
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={saving}>
        {saving ? "Saving..." : "Save the commitment"}
      </Button>
      <Button type="button" variant="secondary" disabled={saving} onClick={onSignAgain}>
        Ask them to sign again
      </Button>
    </form>
  );
};
