import { Check } from "lucide-react";
import { dayCount, describeCount, isHabitDone, type Tracker } from "@/lib/habits";
import { SLOTS, WEEKDAYS, type Report } from "@/lib/patterns";
import { cn } from "@/lib/utils";

/** The suggested day in three parts. Each line is ticked as today's record reaches it. */
export const DayPattern = ({ report, tracker, today }: { report: Report; tracker: Tracker; today: string }) => {
  const isReached = (key: string, upTo: number) => {
    const habit = tracker.habits.find((item) => item.key === key)!;
    return dayCount(tracker, habit, today) >= upTo || isHabitDone(tracker, habit, today);
  };
  return (
    <>
      <div className="grid gap-4 md:grid-cols-3">
        {SLOTS.map((slot, index) => (
          <section key={slot} aria-label={slot} className="rounded-[2rem] bg-sky p-6 text-sky-foreground">
            <h3 className="text-2xl font-extrabold">{slot}</h3>
            {report.day[index].length === 0 ? (
              <p className="mt-4">Nothing here. Rest, or get ahead.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {report.day[index].map((item) => {
                  const reached = isReached(item.key, item.upTo);
                  return (
                    <li key={item.key} className="flex items-start gap-3">
                      <span aria-hidden="true" className={cn("mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-current", reached && "border-flame bg-flame text-flame-foreground")}>
                        {reached && <Check className="h-4 w-4" strokeWidth={4} />}
                      </span>
                      <span className="min-w-0 [overflow-wrap:anywhere]">
                        <span className="block text-lg font-bold leading-snug">{item.name}</span>
                        <span>
                          {describeCount(item.amount, item.unit)}
                          {item.changed && <strong>, changed for you</strong>}
                          {reached && <span className="sr-only">, done today</span>}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ))}
      </div>
      {report.week.length > 0 && (
        <p className="mt-5 text-lg [overflow-wrap:anywhere]">
          <strong>Every week:</strong> {report.week.map(({ name, weekday }) => `${name} on ${WEEKDAYS[weekday]}`).join(", ")}.
        </p>
      )}
    </>
  );
};
