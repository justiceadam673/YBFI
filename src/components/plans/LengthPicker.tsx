"use client";

import { useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { daysBetween, formatDay } from "@/lib/dates";
import { describePace, finishDay, LEAST_A_DAY, LENGTH_UNITS, longestPlan, type LengthUnit, type PlanKind } from "@/lib/readingPlans";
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

const lengthInDays = (start: string, { count, unit }: Length) =>
  Number.isInteger(count) && count > 0 && count <= 1000 ? daysBetween(start, finishDay(start, count, unit)) + 1 : 0;

export const isLengthAllowed = (start: string, length: Length, kind: PlanKind, left: number) => {
  const days = lengthInDays(start, length);
  return days > 0 && days <= longestPlan(kind, left);
};

/** The longest of the ready-made lengths that fits, or the exact limit when none does. */
export const usualLength = (start: string, kind: PlanKind, left: number): Length =>
  PRESETS.findLast(({ length }) => isLengthAllowed(start, length, kind, left))?.length ?? { count: longestPlan(kind, left), unit: "days" };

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
  const [wantsOwn, setOwn] = useState(false);
  const own = wantsOwn || !PRESETS.some(({ length }) => length.count === value.count && length.unit === value.unit);
  const isPreset = (length: Length) => !own && length.count === value.count && length.unit === value.unit;
  const allowed = isLengthAllowed(start, value, kind, left);
  const longest = longestPlan(kind, left);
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
        {PRESETS.filter(({ length }) => isLengthAllowed(start, length, kind, left)).map(({ name, length }) =>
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
        {left < 1
          ? "Fill in what you will read to see the pace."
          : end
            ? `${describePace(kind, left, daysBetween(start, end) + 1)}. You finish on ${formatDay(end)}.`
            : `Choose from 1 to ${longest} days. Read at least ${LEAST_A_DAY[kind]} ${kind === "bible" ? "chapters" : "pages"} a day.`}
      </p>
    </fieldset>
  );
};
