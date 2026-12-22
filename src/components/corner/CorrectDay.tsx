"use client";

import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { autoCount, dayCount, HABIT_LIMITS, HABIT_UNITS, type Tracker } from "@/lib/habits";

interface CorrectDayProps {
  tracker: Tracker;
  day: string;
  /** Only the super admin sees the reason. */
  withReason: boolean;
  saving: boolean;
  onSave: (counts: Record<string, number>, review?: string) => void;
}

/** Every habit of one day, and why it was missed, open to correction. */
export const CorrectDay = ({ tracker, day, withReason, saving, onSave }: CorrectDayProps) => {
  const [totals, setTotals] = useState<Record<string, string>>(() => Object.fromEntries(tracker.habits.map((habit) => [habit.key, String(dayCount(tracker, habit, day))])));
  const [review, setReview] = useState(tracker.days[day]?.review ?? "");
  const autoOf = (key: string) => autoCount(tracker.days[day], tracker.habits.find((habit) => habit.key === key)!);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    // Plans, the Daily Walk and the money record add their own part, so only the rest is stored.
    onSave(Object.fromEntries(Object.entries(totals).map(([key, total]) => [key, Math.max(0, Number(total) - autoOf(key))])), withReason ? review : undefined);
  };
  return (
    <form onSubmit={submit} className="space-y-6">
      <ul className="divide-y border-y">
        {tracker.habits.map((habit) => {
          const auto = autoOf(habit.key);
          return (
            <li key={habit.key} className="flex items-center gap-4 py-3">
              <label htmlFor={`day-${habit.key}`} className="min-w-0 flex-1">
                <span className="block font-bold [overflow-wrap:anywhere]">{habit.name}</span>
                <span className="text-sm text-muted-foreground">
                  {HABIT_UNITS[habit.unit].many}
                  {auto > 0 && `, ${auto} counted by the site`}
                </span>
              </label>
              <Input
                id={`day-${habit.key}`}
                type="number"
                inputMode="numeric"
                required
                min={auto}
                max={HABIT_LIMITS.count}
                className="w-28"
                value={totals[habit.key] ?? "0"}
                onChange={(event) => setTotals({ ...totals, [habit.key]: event.target.value })}
              />
            </li>
          );
        })}
      </ul>
      {withReason && (
        <label className="block font-bold">
          Reason for missing this day
          <Textarea maxLength={1000} rows={3} className="mt-3 font-normal" value={review} onChange={(event) => setReview(event.target.value)} />
        </label>
      )}
      <Button type="submit" size="lg" disabled={saving}>
        {saving ? "Saving..." : "Save this day"}
      </Button>
    </form>
  );
};
