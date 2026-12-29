"use client";

import { type FormEvent, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  CORE_HABITS, describeCount, HABIT_LIMITS, HABIT_UNITS, isCore, isMoneyHabit, leastGoal, MORE_HABITS, PERIOD_WORDS, PERIODS, type Habit, type HabitUnit, type LeastGoals,
} from "@/lib/habits";

interface EditHabitsProps {
  habits: Habit[];
  /** The lowest goals this member may choose for the core habits. */
  least: LeastGoals;
  /** For the super admin, who may go below them. */
  free?: boolean;
  saveLabel?: string;
  saving: boolean;
  onSave: (habits: Habit[]) => void;
}

/** Daily, weekly or monthly. */
const PeriodSelect = ({ habit, onChange }: { habit: Habit; onChange: (every: Habit["every"]) => void }) => (
  <Select value={habit.every} onValueChange={(every) => onChange(every as Habit["every"])}>
    <SelectTrigger aria-label={`How often for ${habit.name || "this habit"}`}>
      <SelectValue />
    </SelectTrigger>
    <SelectContent>
      {PERIODS.map((every) => (
        <SelectItem key={every} value={every}>
          a {PERIOD_WORDS[every].one}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
);

const newKey = () => `own-${Math.random().toString(36).slice(2, 10)}`;

/** Choose what to track, how it is counted and the goal. */
export const EditHabits = ({ habits, least: leastGoals, free = false, saveLabel = "Save my habits", saving, onSave }: EditHabitsProps) => {
  const [list, setList] = useState(habits);
  const change = (key: string, values: Partial<Habit>) => setList(list.map((habit) => (habit.key === key ? { ...habit, ...values } : habit)));
  const suggestions = MORE_HABITS.filter((habit) => !list.some((item) => item.key === habit.key));
  const isFull = list.length >= HABIT_LIMITS.habits;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave(list);
  };

  return (
    <form onSubmit={submit} className="min-w-0 space-y-6">
      <ul className="space-y-3">
        {list.filter((habit) => isCore(habit.key)).map((habit) => {
          const least = free ? 1 : leastGoal(CORE_HABITS.find((core) => core.key === habit.key)!, leastGoals);
          return (
            <li key={habit.key} className="flex flex-wrap items-center gap-3 rounded-2xl bg-card p-4">
              <label htmlFor={`goal-${habit.key}`} className="min-w-0 flex-1">
                <span className="block font-bold">{habit.name}</span>
                <span className="text-sm text-muted-foreground">
                  {free ? `${HABIT_UNITS[habit.unit].many} a ${habit.every}` : `At least ${describeCount(least, habit.unit)} a ${habit.every}`}
                </span>
              </label>
              <Input
                id={`goal-${habit.key}`}
                type="number"
                inputMode="numeric"
                required
                min={least}
                max={HABIT_LIMITS.goal}
                className="w-24"
                value={habit.goal || ""}
                onChange={(event) => change(habit.key, { goal: Number(event.target.value) })}
              />
              {isMoneyHabit(habit.key) && (
                <div className="w-full sm:w-36">
                  <PeriodSelect habit={habit} onChange={(every) => change(habit.key, { every })} />
                </div>
              )}
            </li>
          );
        })}
        {list.filter((habit) => !isCore(habit.key)).map((habit) => (
          <li key={habit.key} className="space-y-2 rounded-2xl bg-card p-4">
            <div className="flex gap-2">
              <Input
                required
                maxLength={HABIT_LIMITS.name}
                aria-label="Name of the habit"
                placeholder="Name of the habit"
                className="font-bold"
                value={habit.name}
                onChange={(event) => change(habit.key, { name: event.target.value })}
              />
              <Button
                type="button"
                variant="secondary"
                size="icon"
                className="h-12 w-12 shrink-0"
                aria-label={`Remove ${habit.name || "this habit"}`}
                onClick={() => setList(list.filter((item) => item.key !== habit.key))}
              >
                <Trash2 />
              </Button>
            </div>
            <div className="grid grid-cols-[4.5rem_1fr_1fr] gap-2">
              <Input
                type="number"
                inputMode="numeric"
                required
                min={1}
                max={HABIT_LIMITS.goal}
                aria-label={`Goal for ${habit.name}`}
                className="px-3"
                value={habit.goal || ""}
                onChange={(event) => change(habit.key, { goal: Number(event.target.value) })}
              />
              <Select value={habit.unit} onValueChange={(unit) => change(habit.key, { unit: unit as HabitUnit })}>
                <SelectTrigger aria-label={`What to count for ${habit.name}`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(HABIT_UNITS).map(([unit, { many }]) => (
                    <SelectItem key={unit} value={unit}>
                      {many}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <PeriodSelect habit={habit} onChange={(every) => change(habit.key, { every })} />
            </div>
          </li>
        ))}
      </ul>

      {!isFull && (
        <div>
          <p className="font-bold">Add a habit</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {suggestions.map((habit) => (
              <Button key={habit.key} type="button" variant="secondary" onClick={() => setList([...list, habit])}>
                <Plus /> {habit.name}
              </Button>
            ))}
            <Button type="button" variant="outline" onClick={() => setList([...list, { key: newKey(), name: "", unit: "times", goal: 1, every: "day" }])}>
              <Plus /> Another habit
            </Button>
          </div>
        </div>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={saving}>
        {saving ? "Saving..." : saveLabel}
      </Button>
    </form>
  );
};
