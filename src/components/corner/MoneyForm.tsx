"use client";

import { type FormEvent, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MONEY_KINDS, type Currency, type MoneyEntry } from "@/lib/wealth";

export const kindName = (kind: MoneyEntry["kind"]) => (kind === "worth" ? "Total worth" : MONEY_KINDS.find((item) => item.key === kind)!.name);

export type MoneyInput = Pick<MoneyEntry, "kind" | "day" | "amount" | "currency"> & { rate: number | null; note: string };

interface MoneyFormProps {
  today: string;
  /** Naira for one dollar, as last entered. */
  rate: number | null;
  /** An entry to correct. Without it the form adds a new one. */
  entry?: MoneyEntry;
  onSave: (entry: MoneyInput) => Promise<unknown>;
}

export const MoneyForm = ({ today, rate: lastRate, entry, onSave }: MoneyFormProps) => {
  const entryRate = entry?.currency === "NGN" && entry.usd ? Math.round((entry.amount / entry.usd) * 100) / 100 : null;
  const [kind, setKind] = useState<MoneyEntry["kind"]>(entry?.kind ?? "income");
  const [amount, setAmount] = useState(entry ? String(entry.amount) : "");
  const [currency, setCurrency] = useState<Currency>(entry?.currency ?? "USD");
  const [rate, setRate] = useState(String(entryRate ?? lastRate ?? ""));
  const [day, setDay] = useState(entry?.day ?? today);
  const [note, setNote] = useState(entry?.note ?? "");

  const save = useMutation({
    mutationFn: () => onSave({ kind, day, amount: Number(amount), currency, rate: currency === "NGN" ? Number(rate) : null, note }),
    onSuccess: () => {
      if (entry) return;
      setAmount("");
      setNote("");
    },
    onError: (error) => toast.error(error.message),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };

  return (
    <form onSubmit={submit} className="min-w-0 space-y-5">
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
          <Label htmlFor="money-rate">Naira for one dollar</Label>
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
      <Button type="submit" size="lg" className="w-full" disabled={save.isPending}>
        {save.isPending ? "Saving..." : "Save"}
      </Button>
    </form>
  );
};
