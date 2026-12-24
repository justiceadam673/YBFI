import { Check } from "lucide-react";
import { TransitionLink } from "@/components/site/PageTransition";
import { describeReading, isActive, planDays, type ReadingPlan } from "@/lib/readingPlans";

/** What the challenges for all billionaires ask for today. Shows nothing when none is under way. */
export const TodaysChallenges = ({ plans, today }: { plans: ReadingPlan[]; today: string }) => {
  const running = plans.filter((plan) => plan.challenge_id && isActive(plan) && plan.anchor.day <= today);
  if (running.length === 0) return null;
  return (
    <section aria-labelledby="todays-challenges" className="mb-14 rounded-[2rem] bg-ink p-6 text-white sm:p-10">
      <h2 id="todays-challenges" className="text-3xl font-extrabold sm:text-4xl">
        Reading together today
      </h2>
      <ul className="mt-6 divide-y divide-white/25 border-y border-white/25">
        {running.map((plan) => {
          const { from, to } = planDays(plan, today)[0];
          const done = plan.position >= to;
          return (
            <li key={plan.id} className="flex flex-wrap items-center justify-between gap-4 py-5">
              <div className="min-w-0 flex-1 basis-60">
                <p className="font-bold text-flame">{plan.title}</p>
                <p className="mt-1 text-2xl font-extrabold leading-tight [overflow-wrap:anywhere]">{describeReading(plan, from, to)}</p>
              </div>
              {done ? (
                <p className="flex items-center gap-2 font-bold">
                  <Check className="h-5 w-5" aria-hidden="true" /> {to > from ? "Read" : "Day off"}
                </p>
              ) : (
                <TransitionLink
                  href="/billionaires-corner/reading"
                  label="Reading plans"
                  className="rounded-full bg-flame px-6 py-3 font-bold text-flame-foreground transition-transform duration-300 hover:scale-105 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  Read now<span className="sr-only">: {plan.title}</span>
                </TransitionLink>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
};
