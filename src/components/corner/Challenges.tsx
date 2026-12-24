"use client";

import { type FormEvent, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BookOpen } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/site/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api } from "@/lib/api";
import { CHALLENGE_LIMITS, lastDay, type Challenge, type ChallengeProgress } from "@/lib/challenges";
import { unwrap } from "@/lib/community";
import { daysBetween, formatDay } from "@/lib/dates";
import { BIBLE_SCOPES, describePace, finishDay, planChapters } from "@/lib/readingPlans";

type Scope = Challenge["scope"];

const GROUPS: { name: string; scopes: Scope[] }[] = [
  { name: "One book", scopes: ["proverbs", "psalms", "psalms-proverbs"] },
  { name: "One section", scopes: ["law", "history", "wisdom", "prophets", "gospels", "acts", "letters", "revelation", "old", "new"] },
  { name: "The whole Bible", scopes: ["whole", "chronological", "sections", "together"] },
];

const describe = (scope: Scope) => BIBLE_SCOPES.find((item) => item.key === scope)!;
const inMonths = (months: number) => `${months} ${months === 1 ? "month" : "months"}`;

/** Where the leaders set Bible reading for everyone in the Corner. */
export const Challenges = ({ challenges, today }: { challenges: ChallengeProgress[]; today: string }) => {
  const queryClient = useQueryClient();
  const [scope, setScope] = useState<Scope>("proverbs");
  const [months, setMonths] = useState("1");
  const [monthly, setMonthly] = useState(true);
  const [start, setStart] = useState(today);
  const [ending, setEnding] = useState<ChallengeProgress | null>(null);
  const count = Math.floor(Number(months));
  const valid = count >= 1 && count <= CHALLENGE_LIMITS.months && start !== "";
  const again = monthly && count > 1;

  const change = useMutation({
    mutationFn: async (end: ChallengeProgress | null) => {
      await unwrap(end ? api.remove(`corner/challenges/${end.id}`) : api.post("corner/challenges", { scope, months: count, monthly: again, start_day: start }));
      // The leader follows it too.
      await Promise.all(["corner-members", "corner-member", "reading-plans"].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
    },
    onSuccess: (_, ended) => {
      setEnding(null);
      toast.success(ended ? `${ended.title} has ended for everyone.` : `${describe(scope).name} is set for all billionaires.`);
    },
    onError: (error) => {
      setEnding(null);
      toast.error(error.message);
    },
  });
  const choose = (next: Scope) => {
    setScope(next);
    // Only the short books are usually read again each month.
    setMonthly(GROUPS[0].scopes.includes(next));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    change.mutate(null);
  };

  return (
    <section aria-labelledby="corner-challenges" className="mt-16">
      <h2 id="corner-challenges" className="text-3xl font-extrabold sm:text-4xl">
        Reading challenges
      </h2>
      <p className="mt-2 max-w-2xl text-lg text-muted-foreground">Set Bible reading for all billionaires. Each one gets it beside their own plan and sees what to read every day. They can't change it or stop it.</p>
      <div className="mt-6 grid gap-8 lg:grid-cols-2 lg:gap-14">
        <form onSubmit={submit} className="min-w-0 space-y-5 self-start rounded-[2rem] bg-card p-6 sm:p-8">
          <div className="space-y-2">
            <Label htmlFor="challenge-scope">What should they read?</Label>
            <Select value={scope} onValueChange={(value) => choose(value as Scope)}>
              <SelectTrigger id="challenge-scope">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {GROUPS.map((group) => (
                  <SelectGroup key={group.name}>
                    <SelectLabel>{group.name}</SelectLabel>
                    {group.scopes.map((key) => (
                      <SelectItem key={key} value={key}>
                        {describe(key).name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
            <p className="text-muted-foreground">{describe(scope).detail}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="challenge-months">How many months?</Label>
              <Input id="challenge-months" type="number" inputMode="numeric" required min={1} max={CHALLENGE_LIMITS.months} value={months} onChange={(event) => setMonths(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="challenge-start">It begins on</Label>
              <Input id="challenge-start" type="date" required min={today} value={start} onChange={(event) => setStart(event.target.value)} />
            </div>
          </div>
          {count > 1 && (
            <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-secondary p-4 font-semibold text-secondary-foreground">
              <input type="checkbox" className="h-5 w-5 shrink-0 accent-[hsl(234_86%_45%)]" checked={monthly} onChange={(event) => setMonthly(event.target.checked)} />
              Read all of it again every month
            </label>
          )}
          {valid && (
            <p aria-live="polite" className="rounded-2xl bg-sky p-4 font-semibold text-sky-foreground">
              {describePace("bible", planChapters(scope).length, daysBetween(start, finishDay(start, again ? 1 : count, "months")) + 1)}. {again ? "The last month ends" : "It ends"} on {formatDay(finishDay(start, count, "months"))}.
            </p>
          )}
          <Button type="submit" size="lg" disabled={change.isPending || !valid}>
            <BookOpen /> Set it for everyone
          </Button>
        </form>
        {challenges.length === 0 ? (
          <p className="text-lg">No challenge is set.</p>
        ) : (
          <ul className="divide-y self-start border-y">
            {challenges.map((challenge) => (
              <li key={challenge.id} className="flex items-center gap-4 py-4">
                <div className="min-w-0 flex-1">
                  <p className="text-xl font-extrabold">{challenge.title}</p>
                  <p className="text-muted-foreground">
                    {challenge.monthly ? `Every month for ${inMonths(challenge.months)}` : `In ${inMonths(challenge.months)}`}, {formatDay(challenge.start_day)} to {formatDay(lastDay(challenge))}
                  </p>
                  <p className="mt-1 font-semibold">
                    {challenge.start_day > today
                      ? "Not started yet."
                      : `${Math.floor(challenge.share * 100)}% read on average. ${challenge.finished} of ${challenge.people} finished${challenge.monthly ? " this month" : ""}.`}
                  </p>
                </div>
                <Button variant="secondary" disabled={change.isPending} aria-label={`End ${challenge.title}`} onClick={() => setEnding(challenge)}>
                  End
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <ConfirmDialog
        open={ending !== null}
        destructive
        busy={change.isPending}
        title={`End ${ending?.title} for everyone?`}
        description="It leaves everyone's reading plans. What they have read stays in their records."
        confirmLabel="End the challenge"
        onConfirm={() => ending && change.mutate(ending)}
        onClose={() => setEnding(null)}
      />
    </section>
  );
};
