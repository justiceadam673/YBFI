"use client";

import { type FormEvent, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useRefreshTracker } from "@/hooks/useTracker";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { WHO_CAN_SEE } from "@/lib/corner";
import { CORE_HABITS, describeCount, inStreak } from "@/lib/habits";
import { LEAST_A_DAY } from "@/lib/readingPlans";

const daily = CORE_HABITS.filter(inStreak);

const rules = [
  { title: "Every day counts", text: `${daily.map((habit) => `${habit.name}: ${describeCount(habit.goal, habit.unit)}`).join(". ")}. These are the least. You can raise them, never remove them.` },
  { title: "Today closes at midnight", text: "You can't fill in a day that has passed. If you miss a day, your streak goes back to zero, and you write why before your next day opens." },
  { title: "Finish what you start", text: `One Bible plan and one book at a time, at ${LEAST_A_DAY.bible} chapters and ${LEAST_A_DAY.book} pages a day or more. A plan can get more time once.` },
  { title: "Honour God with your money", text: "Write down what comes in. Give at least 10% and save or invest at least 20%. You choose to track income, giving, saving and investing daily, weekly or monthly, and they never touch your streak." },
  { title: "You are not alone", text: WHO_CAN_SEE },
];

/** The agreement a member signs before Billionaire's Corner opens to them. */
export const CommitmentForm = ({ today }: { today: string }) => {
  const refresh = useRefreshTracker();
  const [why, setWhy] = useState("");
  const [goal, setGoal] = useState("");
  const [name, setName] = useState("");

  const sign = useMutation({
    mutationFn: () => unwrap(api.post("tracker/commitment", { why, goal_usd: Number(goal), name, signed_day: today })),
    onSuccess: async () => {
      await refresh();
      window.scrollTo({ top: 0 });
      toast.success("You have signed. Your first day starts now.");
    },
    onError: (error) => toast.error(error.message),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    sign.mutate();
  };

  return (
    <div className="grid gap-12 lg:grid-cols-2 lg:gap-20">
      <section aria-labelledby="corner-rules">
        <h2 id="corner-rules" className="text-3xl font-extrabold leading-tight sm:text-5xl">
          Before you enter, agree to the rules.
        </h2>
        <ul className="mt-8 divide-y border-y">
          {rules.map((rule) => (
            <li key={rule.title} className="py-5">
              <h3 className="text-xl font-bold">{rule.title}</h3>
              <p className="mt-1 text-lg leading-relaxed text-muted-foreground">{rule.text}</p>
            </li>
          ))}
        </ul>
      </section>
      <form onSubmit={submit} className="space-y-6 self-start rounded-[2rem] bg-card p-6 sm:p-10">
        <h2 className="text-2xl font-extrabold sm:text-3xl">My commitment for one year</h2>
        <div className="space-y-2">
          <Label htmlFor="commitment-goal">One year from today I will be worth this much, in dollars</Label>
          <Input id="commitment-goal" type="number" inputMode="numeric" required min={100} max={1_000_000_000_000} placeholder="10000" value={goal} onChange={(event) => setGoal(event.target.value)} />
          <p className="text-sm text-muted-foreground">Everything you own, less everything you owe. The road goes on to $1 billion.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="commitment-why">What will you do for God and for people with it?</Label>
          <Textarea id="commitment-why" required minLength={20} maxLength={1000} rows={4} value={why} onChange={(event) => setWhy(event.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="commitment-name">Sign with your full name</Label>
          <Input id="commitment-name" required maxLength={200} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} />
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={sign.isPending}>
          {sign.isPending ? "Signing..." : "I agree to the rules and sign"}
        </Button>
      </form>
    </div>
  );
};
