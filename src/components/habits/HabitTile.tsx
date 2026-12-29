"use client";

import { type ReactNode, useEffect, useState } from "react";
import { motion } from "motion/react";
import { Check, Minus, Plus } from "lucide-react";
import { useCalmMotion } from "@/hooks/useCalmMotion";
import { HABIT_LIMITS, HABIT_UNITS, PERIOD_WORDS, type Habit } from "@/lib/habits";
import { cn } from "@/lib/utils";

interface HabitTileProps {
  habit: Habit;
  /** The count on the chosen day. */
  count: number;
  /** The part of it that came from a reading plan, the Daily Walk or the money record. */
  auto: number;
  /** The count that is held against the goal: the day's, or the whole week's. */
  total: number;
  done: boolean;
  streak: number;
  /** Where to go to do this habit on the site. */
  link?: ReactNode;
  onCount: (count: number) => void;
}

const round =
  "flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-ink text-white transition-transform duration-300 hover:scale-105 active:scale-90 disabled:opacity-30 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-[hsl(234_86%_45%)]";

/** One habit. The tile fills with gold as the goal comes closer. */
export const HabitTile = ({ habit, count, auto, total, done, streak, link, onCount }: HabitTileProps) => {
  const reducedMotion = useCalmMotion();
  const [typed, setTyped] = useState(String(count));
  useEffect(() => setTyped(String(count)), [count]);
  const unit = HABIT_UNITS[habit.unit];
  const once = habit.unit === "times" && habit.goal === 1;
  const change = (next: number) => {
    const allowed = Math.min(Math.max(Math.round(next) || 0, auto), HABIT_LIMITS.count);
    setTyped(String(allowed));
    if (allowed !== count) onCount(allowed);
  };
  const period = [PERIOD_WORDS[habit.every].one, PERIOD_WORDS[habit.every].many];

  return (
    <div className="relative isolate flex h-full min-h-[17rem] sm:min-h-[21rem] flex-col overflow-hidden rounded-[2rem] bg-sky p-6 text-sky-foreground">
      <motion.div
        aria-hidden="true"
        className="absolute inset-0 -z-10 origin-bottom bg-flame"
        initial={reducedMotion ? false : { scaleY: 0 }}
        animate={{ scaleY: done ? 1 : Math.min(total / habit.goal, 1) }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
      />
      <h3 className="text-xl font-extrabold leading-tight [overflow-wrap:anywhere]">{habit.name}</h3>
      <p className="mt-1 min-h-6 font-medium">{streak > 0 && `${streak} ${streak === 1 ? period[0] : period[1]} in a row`}</p>

      <div className="flex flex-1 flex-col justify-center py-5">
        {once ? (
          <p className="text-5xl font-extrabold tracking-tight [font-stretch:115%]">{done ? "Done" : "Not yet"}</p>
        ) : (
          <>
            <input
              type="number"
              inputMode="numeric"
              min={auto}
              max={HABIT_LIMITS.count}
              aria-label={`${habit.name}: ${unit.many}`}
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              onFocus={(event) => event.target.select()}
              onBlur={() => change(Number(typed))}
              onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
              className="type-massive w-full rounded-xl bg-transparent py-1 text-8xl tabular-nums [appearance:textfield] focus-visible:outline focus-visible:outline-4 focus-visible:outline-[hsl(234_86%_45%)] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
            <p className="mt-2 text-lg font-semibold">
              {habit.every === "day" ? `of ${habit.goal} ${habit.goal === 1 ? unit.one : unit.many}` : `${total} of ${habit.goal} ${habit.goal === 1 ? unit.one : unit.many} this ${habit.every}`}
            </p>
          </>
        )}
        {link && <div className="mt-2">{link}</div>}
      </div>

      {once ? (
        <button
          type="button"
          aria-pressed={count > 0}
          aria-label={`${habit.name} done`}
          disabled={auto > 0}
          onClick={() => change(count > 0 ? 0 : 1)}
          className={cn(round, "w-full gap-2 text-lg font-bold hover:scale-[1.02] disabled:opacity-100")}
        >
          {count > 0 && <Check className="h-5 w-5" strokeWidth={3} />}
          {auto > 0 ? "Counted for you" : count > 0 ? "Done" : "Mark as done"}
        </button>
      ) : (
        <div className="flex justify-between gap-3">
          <button type="button" className={round} aria-label={`${habit.name}: ${unit.step} less`} disabled={count <= auto} onClick={() => change(count - unit.step)}>
            <Minus className="h-6 w-6" />
          </button>
          <button type="button" className={cn(round, "w-auto flex-1 gap-1 text-lg font-bold")} aria-label={`${habit.name}: ${unit.step} more`} onClick={() => change(count + unit.step)}>
            <Plus className="h-6 w-6" /> {unit.step}
          </button>
        </div>
      )}
    </div>
  );
};
