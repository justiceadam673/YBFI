/** Deadlines are whole days in Nigeria (UTC+1), so a program stays open until that day ends. */
export const isDeadlinePassed = (day: string, at = Date.now()) => Date.parse(`${day}T23:59:59.999+01:00`) < at;

/** Today's date in Nigeria as yyyy-MM-dd, moved by a number of days. */
export const nigeriaDay = (offset = 0, at = Date.now()) => new Date(at + 3_600_000 + offset * 86_400_000).toISOString().slice(0, 10);
