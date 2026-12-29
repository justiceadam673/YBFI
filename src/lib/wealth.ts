export const MONEY_KINDS = [
  { key: "income", name: "Income", detail: "Money that came in" },
  { key: "given", name: "Given", detail: "Tithe, offering, helping people" },
  { key: "saved", name: "Saved", detail: "Money put away" },
  { key: "invested", name: "Invested", detail: "Money put to work to grow" },
  { key: "spent", name: "Spent", detail: "Everything else" },
] as const;
export type MoneyKind = (typeof MONEY_KINDS)[number]["key"];

export const CURRENCIES = ["USD", "NGN"] as const;
export type Currency = (typeof CURRENCIES)[number];

export interface MoneyEntry {
  id: string;
  /** "worth" is everything owned less everything owed on that day. */
  kind: MoneyKind | "worth";
  day: string;
  usd: number;
  amount: number;
  currency: Currency;
  note: string | null;
  created_at: string;
}

export interface Wealth {
  entries: MoneyEntry[];
  /** Naira for one dollar, as the member last entered it. */
  rate: number | null;
}

/** The part of the month's income that members of the Corner give and save. */
export const MONEY_RULES = { given: 0.1, saved: 0.2 } as const;

/** Which habit a kind of entry counts for. */
export const MONEY_HABITS: Partial<Record<MoneyEntry["kind"], string>> = { income: "income", given: "giving", saved: "saving", invested: "investing" };

export const LADDER = [1_000, 10_000, 100_000, 1_000_000, 10_000_000, 100_000_000, 1_000_000_000] as const;

export const dollars = (value: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: Math.abs(value) < 100 && value % 1 !== 0 ? 2 : 0 }).format(value);

export const shortDollars = (value: number) =>
  `$${new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value)}`;

export const latestWorth = (entries: MoneyEntry[]) =>
  entries
    .filter((entry) => entry.kind === "worth")
    .reduce<MoneyEntry | null>((last, entry) => (!last || `${entry.day}${entry.created_at}` > `${last.day}${last.created_at}` ? entry : last), null);

export const monthTotals = (entries: MoneyEntry[], month: string) => {
  const totals: Record<MoneyKind, number> = { income: 0, given: 0, saved: 0, invested: 0, spent: 0 };
  for (const entry of entries) if (entry.kind !== "worth" && entry.day.startsWith(month)) totals[entry.kind] += entry.usd;
  return totals;
};

export const monthsBetween = (from: string, to: string) => {
  const [a, b] = [from, to].map((day) => day.split("-").map(Number));
  return Math.max(1, (b[0] - a[0]) * 12 + b[1] - a[1]);
};
