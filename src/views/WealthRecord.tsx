"use client";

import { type FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CommitmentForm } from "@/components/corner/CommitmentForm";
import { CornerFrame } from "@/components/corner/CornerFrame";
import { ConfirmDialog } from "@/components/site/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToday } from "@/hooks/useToday";
import { useRefreshTracker, useTracker } from "@/hooks/useTracker";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { addDays, formatDay } from "@/lib/dates";
import { COMMITMENT_DAYS, isCommitted, type Commitment, type Tracker } from "@/lib/habits";
import {
  dollars, LADDER, latestWorth, MONEY_KINDS, MONEY_RULES, monthsBetween, monthTotals, shortDollars,
  type Currency, type MoneyEntry, type Wealth,
} from "@/lib/wealth";
import { cn } from "@/lib/utils";

const WEALTH_KEY = ["wealth"];
const SHOWN = 20;
const kindName = (kind: MoneyEntry["kind"]) => (kind === "worth" ? "What I am worth" : MONEY_KINDS.find((item) => item.key === kind)!.name);

const EntryForm = ({ today, rate: lastRate }: { today: string; rate: number | null }) => {
  const queryClient = useQueryClient();
  const refreshTracker = useRefreshTracker();
  const [kind, setKind] = useState<MoneyEntry["kind"]>("income");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<Currency>("USD");
  const [rate, setRate] = useState(lastRate ? String(lastRate) : "");
  const [day, setDay] = useState(today);
  const [note, setNote] = useState("");

  const add = useMutation({
    mutationFn: () => unwrap(api.post("wealth", { kind, day, amount: Number(amount), currency, rate: currency === "NGN" ? Number(rate) : null, note })),
    onSuccess: async () => {
      await Promise.all([queryClient.invalidateQueries({ queryKey: WEALTH_KEY }), refreshTracker()]);
      setAmount("");
      setNote("");
      toast.success("It is in your record.");
    },
    onError: (error) => toast.error(error.message),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    add.mutate();
  };

  return (
    <form onSubmit={submit} className="space-y-5 rounded-[2rem] bg-card p-6 sm:p-8">
      <h2 className="text-2xl font-extrabold">Write it down</h2>
      <div className="space-y-2">
        <Label htmlFor="money-kind">What is it?</Label>
        <Select value={kind} onValueChange={(value) => setKind(value as MoneyEntry["kind"])}>
          <SelectTrigger id="money-kind">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MONEY_KINDS.map((item) => (
              <SelectItem key={item.key} value={item.key}>
                {item.name}
              </SelectItem>
            ))}
            <SelectItem value="worth">What I am worth now</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-sm text-muted-foreground">
          {kind === "worth" ? "Everything you own, less everything you owe. Do this on the first of each month." : MONEY_KINDS.find((item) => item.key === kind)!.detail}
        </p>
      </div>
      <div className="grid grid-cols-[1fr_8rem] gap-2">
        <div className="space-y-2">
          <Label htmlFor="money-amount">Amount</Label>
          <Input id="money-amount" type="number" inputMode="decimal" step="0.01" min={kind === "worth" ? undefined : 0.01} required value={amount} onChange={(event) => setAmount(event.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="money-currency">In</Label>
          <Select value={currency} onValueChange={(value) => setCurrency(value as Currency)}>
            <SelectTrigger id="money-currency">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="USD">Dollars</SelectItem>
              <SelectItem value="NGN">Naira</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      {currency === "NGN" && (
        <div className="space-y-2">
          <Label htmlFor="money-rate">Naira for one dollar today</Label>
          <Input id="money-rate" type="number" inputMode="decimal" step="0.01" min={0.01} required value={rate} onChange={(event) => setRate(event.target.value)} />
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="money-day">Day</Label>
          <Input id="money-day" type="date" required max={today} value={day} onChange={(event) => setDay(event.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="money-note">Note (optional)</Label>
          <Input id="money-note" maxLength={200} value={note} onChange={(event) => setNote(event.target.value)} />
        </div>
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={add.isPending}>
        {add.isPending ? "Saving..." : "Save"}
      </Button>
    </form>
  );
};

/** How this month's giving or saving stands against the rule. */
const Rule = ({ name, amount, income, share }: { name: string; amount: number; income: number; share: number }) => {
  const goal = income * share;
  const kept = income > 0 && amount >= goal;
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="text-xl font-bold">{name}</h3>
        <p className="font-semibold tabular-nums">
          {dollars(amount)} of {dollars(goal)}
        </p>
      </div>
      <div className="mt-3 h-6 overflow-hidden rounded-full bg-secondary">
        <div className="h-full origin-left bg-flame transition-transform duration-1000" style={{ transform: `scaleX(${goal > 0 ? Math.min(amount / goal, 1) : 0})` }} />
      </div>
      <p className="mt-2 flex items-center gap-1.5 text-muted-foreground">
        {kept && <Check className="h-5 w-5 text-primary" strokeWidth={3} />}
        {income === 0 ? "Write down your income first." : kept ? "Rule kept this month." : `${dollars(goal - amount)} to go to reach ${share * 100}% of your income.`}
      </p>
    </div>
  );
};

const Record = ({ commitment, today, wealth }: { commitment: Commitment; today: string; wealth: Wealth }) => {
  const queryClient = useQueryClient();
  const refreshTracker = useRefreshTracker();
  const [all, setAll] = useState(false);
  const [deleting, setDeleting] = useState<MoneyEntry | null>(null);
  const { entries, rate } = wealth;
  const worth = latestWorth(entries);
  const now = worth?.usd ?? 0;
  const month = monthTotals(entries, today.slice(0, 7));
  const goalDay = addDays(commitment.signed_day, COMMITMENT_DAYS);
  const needed = Math.max(0, commitment.goal_usd - now) / monthsBetween(today, goalDay);

  const remove = useMutation({
    mutationFn: (id: string) => unwrap(api.remove(`wealth/${id}`)),
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: WEALTH_KEY }), refreshTracker()]),
    onError: (error) => toast.error(error.message),
    onSettled: () => setDeleting(null),
  });

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <section className="flex flex-col justify-between gap-10 rounded-[2rem] bg-brand p-6 text-white sm:p-10" aria-labelledby="worth">
          <div>
            <h2 id="worth" className="text-xl font-bold">
              What I am worth
            </h2>
            <p className="mt-4 text-[clamp(3rem,9vw,7.5rem)] font-extrabold leading-none tracking-tight tabular-nums [font-stretch:115%]">
              {Math.abs(now) < 1_000_000 ? dollars(now) : shortDollars(now)}
            </p>
            <p className="mt-4 text-lg">{worth ? `Written on ${formatDay(worth.day)}.` : "Choose \"What I am worth now\" and write your first number."}</p>
          </div>
          <div>
            <p className="text-lg">
              My goal is <strong className="text-flame">{dollars(commitment.goal_usd)}</strong> by {formatDay(goalDay)}.{" "}
              {needed > 0 ? `I need to grow by ${dollars(Math.ceil(needed))} every month.` : "I have reached it."}
            </p>
            <p className="mt-3 text-lg [overflow-wrap:anywhere]">Why: {commitment.why}</p>
          </div>
        </section>
        <EntryForm today={today} rate={rate} />
      </div>

      <section className="mt-16" aria-labelledby="ladder">
        <h2 id="ladder" className="text-3xl font-extrabold sm:text-4xl">
          The road to $1 billion
        </h2>
        <ol className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {LADDER.map((step, index) => {
            const reached = now >= step;
            const share = reached ? 1 : Math.max(0, (now - (LADDER[index - 1] ?? 0)) / (step - (LADDER[index - 1] ?? 0)));
            return (
              <li key={step} className="relative isolate flex h-32 flex-col justify-between overflow-hidden rounded-2xl bg-sky p-4 text-sky-foreground">
                <span aria-hidden="true" className="absolute inset-0 -z-10 origin-bottom bg-flame transition-transform duration-1000" style={{ transform: `scaleY(${share})` }} />
                <span className="font-semibold">{reached ? "Reached" : share > 0 || index === 0 || now >= LADDER[index - 1] ? "Next" : "Ahead"}</span>
                <span className="text-3xl font-extrabold tracking-tight [font-stretch:112%]">{shortDollars(step)}</span>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="mt-16 grid gap-14 lg:grid-cols-2 lg:gap-20">
        <section aria-labelledby="month" className="space-y-8">
          <h2 id="month" className="text-3xl font-extrabold sm:text-4xl">
            This month
          </h2>
          <dl className="grid grid-cols-2 gap-6">
            {(["income", "spent"] as const).map((kind) => (
              <div key={kind}>
                <dt className="font-semibold text-muted-foreground">{kindName(kind)}</dt>
                <dd className="text-3xl font-extrabold tabular-nums sm:text-4xl">{dollars(month[kind])}</dd>
              </div>
            ))}
          </dl>
          <Rule name="Give 10%" amount={month.given} income={month.income} share={MONEY_RULES.given} />
          <Rule name="Save or invest 20%" amount={month.saved} income={month.income} share={MONEY_RULES.saved} />
        </section>

        <section aria-labelledby="record">
          <h2 id="record" className="text-3xl font-extrabold sm:text-4xl">
            My record
          </h2>
          <p className="mt-2 text-muted-foreground">No other member can see it.</p>
          {entries.length === 0 ? (
            <p className="mt-6 text-lg">Nothing is written down yet. Start with what you are worth now.</p>
          ) : (
            <ul className="mt-6 divide-y border-y">
              {(all ? entries : entries.slice(0, SHOWN)).map((entry) => (
                <li key={entry.id} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{kindName(entry.kind)}</p>
                    <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
                      {formatDay(entry.day)}
                      {entry.currency === "NGN" && `, ₦${entry.amount.toLocaleString("en-US")}`}
                      {entry.note && `, ${entry.note}`}
                    </p>
                  </div>
                  <p className={cn("text-xl font-extrabold tabular-nums", entry.usd < 0 && "text-destructive")}>{dollars(entry.usd)}</p>
                  <Button
                    variant="secondary"
                    size="icon"
                    aria-label={`Delete ${kindName(entry.kind)} ${dollars(entry.usd)}`}
                    onClick={() => setDeleting(entry)}
                  >
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {!all && entries.length > SHOWN && (
            <Button variant="secondary" className="mt-5" onClick={() => setAll(true)}>
              Show all {entries.length}
            </Button>
          )}
        </section>
      </div>
      <ConfirmDialog
        open={deleting !== null}
        title="Delete this line?"
        description={deleting ? `${kindName(deleting.kind)}, ${dollars(deleting.usd)}, ${formatDay(deleting.day)}.` : ""}
        confirmLabel="Delete"
        destructive
        busy={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        onClose={() => setDeleting(null)}
      />
    </>
  );
};

const WealthRecord = ({ serverDay, tracker: initialTracker, wealth: initialWealth }: { serverDay: string; tracker: Tracker; wealth: Wealth }) => {
  const today = useToday(serverDay);
  const { tracker } = useTracker(initialTracker);
  const { data: wealth } = useQuery({ queryKey: WEALTH_KEY, queryFn: () => unwrap(api.get<Wealth>("wealth")), initialData: initialWealth });
  return (
    <CornerFrame title="Wealth" intro="Know your numbers, in dollars. What you give and save here also counts in your week.">
      {isCommitted(tracker, today) && tracker.commitment ? (
        <Record commitment={tracker.commitment} today={today} wealth={wealth} />
      ) : (
        <CommitmentForm today={today} />
      )}
    </CornerFrame>
  );
};

export default WealthRecord;
