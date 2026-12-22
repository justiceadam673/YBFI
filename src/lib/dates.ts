/** Deadlines are whole days in Nigeria (UTC+1), so a program stays open until that day ends. */
export const isDeadlinePassed = (day: string, at = Date.now()) => Date.parse(`${day}T23:59:59.999+01:00`) < at;

/** Today's date in Nigeria as yyyy-MM-dd, moved by a number of days. */
export const nigeriaDay = (offset = 0, at = Date.now()) => new Date(at + 3_600_000 + offset * 86_400_000).toISOString().slice(0, 10);

const dayParts = (day: string) => {
  const date = new Date(`${day.slice(0, 10)}T12:00:00Z`);
  const part = (options: Intl.DateTimeFormatOptions) => date.toLocaleDateString("en-GB", { ...options, timeZone: "UTC" });
  return { day: part({ day: "numeric" }), month: part({ month: "short" }), year: part({ year: "numeric" }) };
};

/** A stored yyyy-MM-dd day as "4 Jan 2027", the same in every time zone. */
export const formatDay = (day: string) => {
  const { day: number, month, year } = dayParts(day);
  return `${number} ${month} ${year}`;
};

/** Two stored days as "4 to 8 Jan 2027", leaving out what they share. */
export const formatDayRange = (start: string, end?: string | null) => {
  if (!end || end === start) return formatDay(start);
  const from = dayParts(start);
  const to = dayParts(end);
  if (from.year !== to.year) return `${formatDay(start)} to ${formatDay(end)}`;
  return from.month === to.month ? `${from.day} to ${formatDay(end)}` : `${from.day} ${from.month} to ${formatDay(end)}`;
};

const DAY_MS = 86_400_000;
const dayTime = (day: string) => Date.parse(`${day}T00:00:00Z`);

/** Moves a yyyy-MM-dd day by a number of days. */
export const addDays = (day: string, count: number) => new Date(dayTime(day) + count * DAY_MS).toISOString().slice(0, 10);

/** Whole days from one yyyy-MM-dd day to another. */
export const daysBetween = (from: string, to: string) => Math.round((dayTime(to) - dayTime(from)) / DAY_MS);

/** The Monday of the week a yyyy-MM-dd day is in. */
export const weekStart = (day: string) => addDays(day, -((new Date(dayTime(day)).getUTCDay() + 6) % 7));

export const isDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(dayTime(value));

/** The member's own calendar day, or the day before it, wherever they live. */
export const isTodayOrYesterday = (day: string, at = Date.now()) => {
  const age = at - dayTime(day);
  return isDay(day) && age > -14 * 3_600_000 && age < 60 * 3_600_000;
};
