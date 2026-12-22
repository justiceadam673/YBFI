"use client";

import { type ReactNode, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { EditHabits } from "@/components/habits/EditHabits";
import { HabitTile } from "@/components/habits/HabitTile";
import { Flame } from "@/components/site/Flame";
import { PageFrame } from "@/components/site/PageFrame";
import { TransitionLink } from "@/components/site/PageTransition";
import { Rise } from "@/components/site/Rise";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useReadingPlans } from "@/hooks/useReadingPlans";
import { useToday } from "@/hooks/useToday";
import { useTracker } from "@/hooks/useTracker";
import { addDays, formatDay, weekStart } from "@/lib/dates";
import { autoCount, dayCount, dayShare, habitStreak, HABIT_UNITS, isHabitDone, periodCount, type Habit, type Tracker } from "@/lib/habits";
import { describeReading, planDays, type PlanKind, type ReadingPlan } from "@/lib/readingPlans";
import { cn } from "@/lib/utils";

const WEEKS = 5;
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** The last five weeks, one flame a day, each as full as the day's habits. */
const Weeks = ({ tracker, today }: { tracker: Tracker; today: string }) => {
  const first = addDays(weekStart(today), -7 * (WEEKS - 1));
  return (
    <ol className="grid grid-cols-7 gap-x-1 gap-y-5 sm:gap-x-4" aria-label="The last five weeks">
      {WEEKDAYS.map((name) => (
        <li key={name} aria-hidden="true" className="text-center text-sm font-semibold text-muted-foreground">
          {name}
        </li>
      ))}
      {Array.from({ length: WEEKS * 7 }, (_, index) => {
        const day = addDays(first, index);
        const share = day > today ? 0 : dayShare(tracker, day);
        return (
          <li key={day} className={cn("flex flex-col items-center gap-1", day > today && "opacity-30")}>
            <Flame fill={share} className="h-14 text-primary sm:h-20" />
            <span className={cn("rounded-full px-2 text-sm font-semibold tabular-nums", day === today && "bg-primary text-primary-foreground")}>
              <span aria-hidden="true">{Number(day.slice(8))}</span>
              <span className="sr-only">
                {formatDay(day)}: {day > today ? "still to come" : `${Math.round(share * 100)}% finished`}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
};

/** What each habit adds up to since the first of the month. */
const MonthTotals = ({ tracker, today }: { tracker: Tracker; today: string }) => {
  const days = Object.keys(tracker.days).filter((day) => day.slice(0, 7) === today.slice(0, 7) && day <= today);
  return (
    <dl className="divide-y border-y">
      {tracker.habits.map((habit) => {
        const total = days.reduce((sum, day) => sum + dayCount(tracker, habit, day), 0);
        return (
          <div key={habit.key} className="flex items-baseline justify-between gap-4 py-4">
            <dt className="min-w-0 text-lg font-semibold [overflow-wrap:anywhere]">{habit.name}</dt>
            <dd className="shrink-0">
              <span className="text-3xl font-extrabold tabular-nums [font-stretch:115%]">{total}</span>{" "}
              {total === 1 ? HABIT_UNITS[habit.unit].one : HABIT_UNITS[habit.unit].many}
            </dd>
          </div>
        );
      })}
    </dl>
  );
};

interface BillionairesCornerProps {
  serverDay: string;
  tracker: Tracker;
  plans: ReadingPlan[];
}

const BillionairesCorner = ({ serverDay, tracker: initialTracker, plans: initialPlans }: BillionairesCornerProps) => {
  const today = useToday(serverDay);
  const { tracker, setCount, saveHabits } = useTracker(initialTracker);
  const plans = useReadingPlans(initialPlans);
  const [showYesterday, setShowYesterday] = useState(false);
  const [editing, setEditing] = useState(false);
  const day = showYesterday ? addDays(today, -1) : today;
  const daily = tracker.habits.filter((habit) => habit.every === "day");
  const weekly = tracker.habits.filter((habit) => habit.every === "week");
  const finished = daily.filter((habit) => isHabitDone(tracker, habit, day)).length;

  const link = (href: string, label: string, text: string) => (
    <TransitionLink href={href} label={label} className="inline-block py-1 font-semibold underline underline-offset-4">
      {text}
    </TransitionLink>
  );
  const planLink = (kind: PlanKind) => {
    const plan = plans.find((item) => item.kind === kind && item.position < item.total && item.anchor.day <= today);
    if (!plan) return link("/plans", "Reading plans", plans.some((item) => item.kind === kind) ? "Open your reading plans" : "Start a reading plan");
    const reading = planDays(plan, today)[0];
    return link("/plans", "Reading plans", plan.position < reading.to ? `Plan: ${describeReading(plan, plan.position, reading.to)}` : "Open your reading plan");
  };
  const links: Record<string, () => ReactNode> = {
    bible: () => planLink("bible"),
    books: () => planLink("book"),
    prayer: () => link("/daily", "Daily Walk", "Pray in the Daily Walk"),
    confession: () => link("/daily", "Daily Walk", "Say today's confession"),
  };

  const tiles = (habits: Habit[]) => (
    <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {habits.map((habit, index) => {
        const auto = autoCount(tracker.days[day], habit);
        return (
          <Rise as="li" key={habit.key} index={index}>
            <HabitTile
              // A new day starts with its own number.
              key={day}
              habit={habit}
              count={dayCount(tracker, habit, day)}
              auto={auto}
              total={periodCount(tracker, habit, day)}
              done={isHabitDone(tracker, habit, day)}
              streak={habitStreak(tracker, habit, today)}
              link={links[habit.key]?.()}
              onCount={(count) => setCount.mutate({ day, key: habit.key, count: count - auto })}
            />
          </Rise>
        );
      })}
    </ul>
  );

  const dayButton = (name: string, yesterday: boolean) => (
    <button
      type="button"
      aria-pressed={showYesterday === yesterday}
      onClick={() => setShowYesterday(yesterday)}
      className="min-h-11 rounded-full px-5 font-semibold transition-colors duration-300 aria-pressed:bg-brand aria-pressed:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      {name}
    </button>
  );

  return (
    <PageFrame
      title="Billionaire's Corner"
      intro="Great lives are built one day at a time. Keep your Bible reading, books, prayer and confession here."
      colour="bg-ink text-flame"
      actions={
        <Button size="lg" className="bg-flame text-flame-foreground hover:bg-flame" onClick={() => setEditing(true)}>
          <SlidersHorizontal /> Edit my habits
        </Button>
      }
    >
      <section aria-labelledby="habits-today">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="habits-today" className="text-3xl font-extrabold sm:text-4xl">
            {daily.length === 0 ? "This week" : finished === daily.length ? "All done. Well done." : `${finished} of ${daily.length} done`}
          </h2>
          <div role="group" aria-label="Which day" className="flex rounded-full bg-secondary p-1.5">
            {dayButton("Yesterday", true)}
            {dayButton("Today", false)}
          </div>
        </div>
        {tiles(daily.length > 0 ? daily : weekly)}
      </section>

      {daily.length > 0 && weekly.length > 0 && (
        <section className="mt-14" aria-labelledby="habits-week">
          <h2 id="habits-week" className="text-3xl font-extrabold sm:text-4xl">
            This week
          </h2>
          {tiles(weekly)}
        </section>
      )}

      <div className="mt-16 grid gap-14 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-20">
        {daily.length > 0 && (
          <section aria-labelledby="habits-weeks">
            <h2 id="habits-weeks" className="mb-6 text-3xl font-extrabold sm:text-4xl">
              Your last five weeks
            </h2>
            <Weeks tracker={tracker} today={today} />
          </section>
        )}
        <section aria-labelledby="habits-month">
          <h2 id="habits-month" className="mb-6 text-3xl font-extrabold sm:text-4xl">
            This month
          </h2>
          <MonthTotals tracker={tracker} today={today} />
        </section>
      </div>

      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-3xl">Edit my habits</DialogTitle>
            <DialogDescription>A new goal counts from today. The days before keep the goal they had.</DialogDescription>
          </DialogHeader>
          <EditHabits
            habits={tracker.habits}
            saving={saveHabits.isPending}
            onSave={(habits) =>
              saveHabits.mutate(
                { day: today, habits },
                {
                  onSuccess: () => {
                    toast.success("Your habits are saved.");
                    setEditing(false);
                  },
                }
              )
            }
          />
        </DialogContent>
      </Dialog>
    </PageFrame>
  );
};

export default BillionairesCorner;
