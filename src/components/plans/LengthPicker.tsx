"use client";

import { useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { daysBetween, formatDay } from "@/lib/dates";
import { describePace, finishDay, LENGTH_UNITS, MAX_PLAN_DAYS, type LengthUnit, type PlanKind } from "@/lib/readingPlans";
import { cn } from "@/lib/utils";

export interface Length {
  count: number;
  unit: LengthUnit;
}

const PRESETS: { name: string; length: Length }[] = [
  { name: "1 month", length: { count: 1, unit: "months" } },
  { name: "3 months", length: { count: 3, unit: "months" } },
  { name: "6 months", length: { count: 6, unit: "months" } },
  { name: "1 year", length: { count: 1, unit: "years" } },
];

export const isLengthAllowed = (start: string, { count, unit }: Length) =>
  Number.isInteger(count) && count > 0 && count <= MAX_PLAN_DAYS && daysBetween(start, finishDay(start, count, unit)) < MAX_PLAN_DAYS;

interface LengthPickerProps {
  legend: string;
  start: string;
  /** Chapters or pages still to read. */
  left: number;
  kind: PlanKind;
  value: Length;
  onChange: (length: Length) => void;
}

/** Choose a year, a month or any other length, and see at once what it means for each day. */
export const LengthPicker = ({ legend, start, left, kind, value, onChange }: LengthPickerProps) => {
  const id = useId();
  const [own, setOwn] = useState(false);
  const isPreset = (length: Length) => !own && length.count === value.count && length.unit === value.unit;
  const allowed = isLengthAllowed(start, value);
  const end = allowed ? finishDay(start, value.count, value.unit) : null;

  const choice = (name: string, checked: boolean, choose: () => void) => (
    <label
      key={name}
      className={cn(
        "flex min-h-12 cursor-pointer items-center justify-center rounded-full px-5 text-center font-semibold transition-colors duration-300 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2",
        checked ? "bg-brand text-white" : "bg-secondary text-secondary-foreground"
      )}
    >
      <input type="radio" name={id} className="sr-only" checked={checked} onChange={choose} />
      {name}
    </label>
  );

  return (
    <fieldset className="space-y-3">
      <legend className="font-bold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {PRESETS.map(({ name, length }) =>
          choice(name, isPreset(length), () => {
            setOwn(false);
            onChange(length);
          })
        )}
        {choice("Another length", own, () => setOwn(true))}
      </div>
      {own && (
        <div className="grid grid-cols-2 gap-2">
          <Input
            type="number"
            inputMode="numeric"
            min={1}
            required
            aria-label="How many"
            value={value.count || ""}
            onChange={(event) => onChange({ ...value, count: Number(event.target.value) })}
          />
          <Select value={value.unit} onValueChange={(unit) => onChange({ ...value, unit: unit as LengthUnit })}>
            <SelectTrigger aria-label="Days, weeks, months or years">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LENGTH_UNITS.map((unit) => (
                <SelectItem key={unit} value={unit} className="capitalize">
                  {unit}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      <p aria-live="polite" className="rounded-2xl bg-sky p-4 font-semibold text-sky-foreground">
        {!allowed || !end
          ? "Choose a length from 1 day to 3 years."
          : left > 0
            ? `${describePace(kind, left, daysBetween(start, end) + 1)}. You finish on ${formatDay(end)}.`
            : `You finish on ${formatDay(end)}.`}
      </p>
    </fieldset>
  );
};
