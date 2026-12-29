"use client";

import { type ReactNode, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { CommitmentForm } from "@/components/corner/CommitmentForm";
import { CornerFrame } from "@/components/corner/CornerFrame";
import { DayPattern } from "@/components/corner/DayPattern";
import { MissedDay } from "@/components/corner/MissedDay";
import { TodaysChallenges } from "@/components/corner/TodaysChallenges";
import { NewMessages } from "@/components/corner/NewMessages";
import { SeasonLaunch } from "@/components/corner/SeasonLaunch";
import { PastSeasons } from "@/components/habits/PastSeasons";
import { EditHabits } from "@/components/habits/EditHabits";
import { HabitTile } from "@/components/habits/HabitTile";
import { MonthTotals, Weeks } from "@/components/habits/Progress";
import { TransitionLink } from "@/components/site/PageTransition";
import { Rise } from "@/components/site/Rise";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useReadingPlans } from "@/hooks/useReadingPlans";
import { useToday } from "@/hooks/useToday";
import { useTracker } from "@/hooks/useTracker";
import { declarations } from "@/data/declarations";
import { itemOfDay } from "@/lib/daily";
import { formatDay } from "@/lib/dates";
import {
  autoCount, dayCount, fullDays, habitStreak, dayToAnswerFor, inStreak, isCommitted, isHabitDone, isMoneyHabit, periodCount, rankAt, seasonToLaunch,
  type Habit, type Tracker,
} from "@/lib/habits";
import { nextSeason, seasonOn } from "@/lib/seasons";
import { studyPattern } from "@/lib/patterns";
import { describeReading, hasOwnPlan, isActive, planDays, type PlanKind, type ReadingPlan } from "@/lib/readingPlans";

interface BillionairesCornerProps {
  serverDay: string;
  tracker: Tracker;
  plans: ReadingPlan[];
  name: string;
}

const BillionairesCorner = ({ serverDay, tracker: initialTracker, plans: initialPlans, name }: BillionairesCornerProps) => {
  const today = useToday(serverDay);
  const { tracker, setCount, saveHabits } = useTracker(initialTracker);
  const plans = useReadingPlans(initialPlans);
  const [editing, setEditing] = useState(false);
  const committed = isCommitted(tracker, today);
  const daily = tracker.habits.filter(inStreak);
  const money = tracker.habits.filter((habit) => isMoneyHabit(habit.key));
  const weekly = tracker.habits.filter((habit) => !isMoneyHabit(habit.key) && habit.every === "week");
  const monthly = tracker.habits.filter((habit) => !isMoneyHabit(habit.key) && habit.every === "month");
  const finished = daily.filter((habit) => isHabitDone(tracker, habit, today)).length;
  const missed = dayToAnswerFor(tracker, today);
  const launching = seasonToLaunch(tracker, today);
  const season = seasonOn(tracker.seasons, today);
  const upcoming = nextSeason(tracker.seasons, today);
  const streak = fullDays(tracker, today);
  const { rank, next } = rankAt(streak);
  const declaration = itemOfDay(declarations, today);
  const confession = tracker.habits.find((habit) => habit.key === "confession")!;
  const confessed = dayCount(tracker, confession, today);

  const link = (href: string, label: string, text: string) => (
    <TransitionLink href={href} label={label} className="inline-block py-1 font-semibold underline underline-offset-4">
      {text}
    </TransitionLink>
  );
  const planLink = (kind: PlanKind) => {
    const plan = plans.find((item) => item.kind === kind && !item.challenge_id && isActive(item) && item.anchor.day <= today);
    if (!plan) return link("/billionaires-corner/reading", "Reading plans", hasOwnPlan(plans, kind) ? "Open your reading plans" : "Start a reading plan");
    const reading = planDays(plan, today)[0];
    return link("/billionaires-corner/reading", "Reading plans", plan.position < reading.to ? `Plan: ${describeReading(plan, plan.position, reading.to)}` : "Open your reading plan");
  };
  const links: Record<string, () => ReactNode> = {
    bible: () => planLink("bible"),
    books: () => planLink("book"),
    confession: () => link("/daily", "Daily Walk", "Confess in the Daily Walk"),
    income: () => link("/billionaires-corner/wealth", "Wealth", "Write down what came in"),
    giving: () => link("/billionaires-corner/wealth", "Wealth", "Write down what you gave"),
    saving: () => link("/billionaires-corner/wealth", "Wealth", "Write down what you saved"),
    investing: () => link("/billionaires-corner/wealth", "Wealth", "Write down what you invested"),
  };

  const tiles = (habits: Habit[]) => (
    <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {habits.map((habit, index) => {
        const auto = autoCount(tracker.days[today], habit);
        return (
          <Rise as="li" key={habit.key} index={index}>
            <HabitTile
              habit={habit}
              count={dayCount(tracker, habit, today)}
              auto={auto}
              total={periodCount(tracker, habit, today)}
              done={isHabitDone(tracker, habit, today)}
              streak={habitStreak(tracker, habit, today)}
              link={links[habit.key]?.()}
              onCount={(count) => setCount.mutate({ day: today, key: habit.key, count: count - auto })}
            />
          </Rise>
        );
      })}
    </ul>
  );

  return (
    <CornerFrame
      title="Billionaire's Corner"
      intro={`Welcome, Billionaire ${name}. We are raising billionaires for Christ: rich in God, rich in character and rich in dollars.`}
      actions={
        committed && (
          <Button size="lg" className="bg-flame text-flame-foreground hover:bg-flame" onClick={() => setEditing(true)}>
            <SlidersHorizontal /> Raise my goals
          </Button>
        )
      }
    >
      <NewMessages />
      {!committed ? (
        <CommitmentForm today={today} />
      ) : launching ? (
        <SeasonLaunch season={launching} tracker={tracker} today={today} />
      ) : missed ? (
        <MissedDay tracker={tracker} day={missed} />
      ) : (
        <>
          <section aria-labelledby="todays-declaration" className="overflow-hidden rounded-[2rem] bg-brand p-6 text-white sm:p-10">
            <h2 id="todays-declaration" className="text-xl font-bold text-flame">
              Say this aloud 3 times in the morning and 3 times in the evening
            </h2>
            <p className="mt-4 max-w-5xl text-[clamp(2rem,5vw,4.5rem)] font-extrabold leading-[1.04] tracking-tight [font-stretch:112%]">{declaration.confession}</p>
            <p className="mt-6 max-w-3xl text-lg leading-relaxed">
              “{declaration.verse}” {declaration.reference} (KJV)
            </p>
            <button
              type="button"
              disabled={confessed >= confession.goal}
              onClick={() => setCount.mutate({ day: today, key: confession.key, count: confessed + 1 - autoCount(tracker.days[today], confession) })}
              className="mt-8 min-h-14 rounded-full bg-flame px-8 text-lg font-bold text-flame-foreground transition-transform duration-300 enabled:hover:scale-105 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {confessed >= confession.goal ? "Said for today" : `I have said it (${confessed} of ${confession.goal} times)`}
            </button>
          </section>

          <section aria-labelledby="full-days" className="my-14 grid gap-x-12 gap-y-4 md:grid-cols-[auto_1fr] md:items-end">
            <h2 id="full-days" className="flex items-end gap-4">
              <span className="type-massive text-[clamp(7rem,18vw,13rem)] tabular-nums">{streak}</span>
              <span className="pb-3 text-xl font-bold leading-tight sm:text-2xl">
                full {streak === 1 ? "day" : "days"}
                <br />
                in a row
              </span>
            </h2>
            <div className="pb-3">
              {season && <p className="text-lg font-bold text-primary [overflow-wrap:anywhere]">{season.name}, since {formatDay(season.start_day)}</p>}
              <p className="text-2xl font-extrabold sm:text-3xl">{rank.name}</p>
              {next && (
                <>
                  <p className="mt-1 text-lg text-muted-foreground">
                    {next.days - streak} more {next.days - streak === 1 ? "day" : "days"} to become {next.name}. A missed day takes you back to zero.
                  </p>
                  <div className="mt-4 h-4 overflow-hidden rounded-full bg-secondary">
                    <div className="h-full origin-left rounded-full bg-flame transition-transform duration-1000" style={{ transform: `scaleX(${(streak - rank.days) / (next.days - rank.days)})` }} />
                  </div>
                </>
              )}
              {upcoming && (
                <p className="mt-5 rounded-2xl bg-sky p-4 text-lg text-sky-foreground [overflow-wrap:anywhere]">
                  <strong>{upcoming.name}</strong> begins on {formatDay(upcoming.start_day)}. Every streak starts again that day, and what you did in this season is kept.
                </p>
              )}
            </div>
          </section>

          <section aria-labelledby="todays-pattern" className="my-14">
            <h2 id="todays-pattern" className="text-3xl font-extrabold sm:text-4xl">
              Your pattern for today
            </h2>
            <p className="mb-6 mt-2 text-lg text-muted-foreground">
              It is made from what you record. {link("/billionaires-corner/progress", "My progress", "See why, and your progress")}
            </p>
            <DayPattern report={studyPattern(tracker, today)} tracker={tracker} today={today} />
          </section>

      <TodaysChallenges plans={plans} today={today} />

      <section aria-labelledby="habits-today">
        <h2 id="habits-today" className="text-3xl font-extrabold sm:text-4xl">
          {finished === daily.length ? "Today is complete. Well done." : `${finished} of ${daily.length} done today`}
        </h2>
        <p className="mt-2 text-lg text-muted-foreground">Today closes at midnight. Missing any of these takes your streak back to zero.</p>
        {tiles(daily)}
      </section>

      {money.length > 0 && (
        <section className="mt-14" aria-labelledby="habits-money">
          <h2 id="habits-money" className="text-3xl font-extrabold sm:text-4xl">
            Your money
          </h2>
          <p className="mt-2 text-lg text-muted-foreground">
            Income, giving, saving and investing never touch your streak. Choose to keep each one daily, weekly or monthly under "Raise my goals".
          </p>
          {tiles(money)}
        </section>
      )}

      {weekly.length > 0 && (
        <section className="mt-14" aria-labelledby="habits-week">
          <h2 id="habits-week" className="text-3xl font-extrabold sm:text-4xl">
            This week
          </h2>
          {tiles(weekly)}
        </section>
      )}

      {monthly.length > 0 && (
        <section className="mt-14" aria-labelledby="habits-this-month">
          <h2 id="habits-this-month" className="text-3xl font-extrabold sm:text-4xl">
            This month
          </h2>
          {tiles(monthly)}
        </section>
      )}

      <div className="mt-16 grid gap-14 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-20">
          <section aria-labelledby="habits-weeks">
            <h2 id="habits-weeks" className="mb-6 text-3xl font-extrabold sm:text-4xl">
              Your last five weeks
            </h2>
            <Weeks tracker={tracker} today={today} />
          </section>
        <section aria-labelledby="habits-month">
          <h2 id="habits-month" className="mb-6 text-3xl font-extrabold sm:text-4xl">
            This month
          </h2>
          <MonthTotals tracker={tracker} today={today} />
        </section>
      </div>
      <PastSeasons tracker={tracker} today={today} />

        </>
      )}

      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-3xl">Raise my goals</DialogTitle>
            <DialogDescription>You can raise a goal or add a habit at any time.
              {tracker.easier_from && tracker.easier_from > today && ` You can lower a goal or remove a habit from ${formatDay(tracker.easier_from)}.`}</DialogDescription>
          </DialogHeader>
          <EditHabits
            habits={tracker.habits}
            least={tracker.least}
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
    </CornerFrame>
  );
};

export default BillionairesCorner;
