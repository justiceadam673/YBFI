import { Flame } from "@/components/site/Flame";
import { addDays, formatDay, weekStart } from "@/lib/dates";
import { clearedDays, dayCount, dayShare, describeCount, HABIT_UNITS, type Tracker } from "@/lib/habits";
import { cn } from "@/lib/utils";

const WEEKS = 5;
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** The days a leader restored, with what was recorded on each. They keep the streak going without adding to it. */
const RestoredDays = ({ tracker, days }: { tracker: Tracker; days: string[] }) => (
  <div className="mt-8">
    <h3 className="text-xl font-extrabold">Restored days</h3>
    <p className="mt-1 text-muted-foreground">These don't count as missed. The streak goes on, and they add nothing to it.</p>
    <ul className="mt-3 divide-y border-y">
      {days.map((day) => {
        const done = tracker.habits.map((habit) => ({ habit, count: dayCount(tracker, habit, day) })).filter(({ count }) => count > 0);
        return (
          <li key={day} className="py-3">
            <p className="font-bold">{formatDay(day)}</p>
            <p className="[overflow-wrap:anywhere]">
              {done.map(({ habit, count }) => `${habit.name}: ${describeCount(count, habit.unit)}`).join(", ") || "Nothing recorded"}
            </p>
          </li>
        );
      })}
    </ul>
  </div>
);

/** The last five weeks, one flame a day, each as full as the day's habits. */
export const Weeks = ({ tracker, today }: { tracker: Tracker; today: string }) => {
  const first = addDays(weekStart(today), -7 * (WEEKS - 1));
  const cleared = clearedDays(tracker, today);
  const restored = [...cleared].filter((day) => day >= first).sort().reverse();
  return (
    <>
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
              <span className={cn("rounded-full px-2 text-sm font-semibold tabular-nums", day === today && "bg-primary text-primary-foreground", cleared.has(day) && "bg-flame text-flame-foreground")}>
                <span aria-hidden="true">{Number(day.slice(8))}</span>
                <span className="sr-only">
                  {formatDay(day)}: {day > today ? "still to come" : `${cleared.has(day) ? "restored, " : ""}${Math.round(share * 100)}% finished`}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
      {restored.length > 0 && <RestoredDays tracker={tracker} days={restored} />}
    </>
  );
};

/** What each habit adds up to since the first of the month. */
export const MonthTotals = ({ tracker, today }: { tracker: Tracker; today: string }) => {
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
