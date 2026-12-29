/* Checks what the Corner's reports find and suggest. Needs no database: node --test tests/patterns.test.mjs */
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve: (name, context, next) => next(name.startsWith("@/") ? new URL(`../src/${name.slice(2)}.ts`, import.meta.url).href : name, context),
});
const { habitSpans, spanAround, spanShare, studyPattern } = await import("../src/lib/patterns.ts");
const { CORE_HABITS } = await import("../src/lib/habits.ts");
const { addDays } = await import("../src/lib/dates.ts");

const TODAY = "2027-03-31"; // A Wednesday.
const FULL = { bible: 3, prayer: 30, confession: 2, books: 10, building: 60 };
const day = (counts, extra = {}) => ({ counts, plans: {}, walk: [], money: {}, review: null, goals: {}, ...extra });
/** The days before today, latest first, from what `of` gives for each. */
const person = (of, length = 28, extra = {}) => ({
  commitment: { signed_day: addDays(TODAY, -length) }, habits: CORE_HABITS, seasons: [], ...extra,
  days: Object.fromEntries(Array.from({ length }, (_, index) => addDays(TODAY, -index - 1)).map((item, index) => [item, of(item, index)])),
});
const found = (tracker, key) => studyPattern(tracker, TODAY).habits.find(({ habit }) => habit.key === key);
const partsOf = (report, key) => report.day.map((slot) => slot.find((item) => item.key === key)?.amount ?? 0);
const adds = (report) => {
  for (const habit of CORE_HABITS.filter((item) => item.every === "day")) assert.equal(partsOf(report, habit.key).reduce((sum, amount) => sum + amount, 0), habit.goal, habit.key);
};

test("spans hold a day, a week from Monday, or a whole month", () => {
  assert.deepEqual(spanAround("day", TODAY), { from: TODAY, to: TODAY });
  assert.deepEqual(spanAround("week", TODAY), { from: "2027-03-29", to: "2027-04-04" });
  assert.deepEqual(spanAround("month", "2027-02-10"), { from: "2027-02-01", to: "2027-02-28" });
  assert.deepEqual(spanAround("month", "2026-12-31"), { from: "2026-12-01", to: "2026-12-31" });
});

test("a span counts what was done and what was not, but not a today that is still open", () => {
  const tracker = person((_, index) => day(index % 2 ? FULL : { prayer: 30 }), 5);
  tracker.days[TODAY] = day({ prayer: 30 });
  const of = (kind, on, key) => { const { from, to } = spanAround(kind, on); const { total, done, of } = habitSpans(tracker, from, to, TODAY).find((span) => span.key === key); return [total, done, of]; };
  assert.deepEqual([of("day", TODAY, "prayer"), of("day", TODAY, "bible")], [[30, 1, 1], [0, 0, 1]]);
  // Monday, Tuesday and an open Wednesday, finished for prayer only.
  assert.deepEqual([of("week", TODAY, "prayer"), of("week", TODAY, "bible")], [[90, 3, 3], [3, 1, 2]]);
  // Nothing is asked of the days before they signed.
  assert.deepEqual(of("month", TODAY, "prayer"), [180, 6, 6]);
  assert.equal(spanShare(habitSpans(tracker, "2027-01-01", "2027-01-31", TODAY)), null);
  // A week that is under way is not a missed one yet.
  assert.deepEqual([of("week", TODAY, "giving"), of("month", TODAY, "giving")], [[0, 0, 1], [0, 0, 1]]);
});

test("nothing is said about a person before three days", () => {
  const report = studyPattern(person(() => day({}), 2), TODAY);
  assert.deepEqual([report.learning, report.suggestions, report.focus], [true, [], null]);
  adds(report);
});

test("a habit begun but not finished is cut into parts of the size they manage", () => {
  const tracker = person(() => day({ ...FULL, prayer: 10, building: 30 }));
  const report = studyPattern(tracker, TODAY);
  assert.deepEqual([found(tracker, "prayer").struggle, found(tracker, "prayer").usual], ["short", 10]);
  assert.deepEqual([partsOf(report, "prayer"), partsOf(report, "building")], [[10, 10, 10], [30, 0, 30]]);
  assert.match(report.suggestions.find(({ key }) => key === "prayer").advice, /10 minutes of 30/);
  // No part is much larger than what they manage.
  const uneven = person(() => day({ ...FULL, prayer: 12 }), 28, { habits: CORE_HABITS.map((habit) => (habit.key === "prayer" ? { ...habit, goal: 25 } : habit)) });
  assert.deepEqual(partsOf(studyPattern(uneven, TODAY), "prayer"), [10, 10, 5]);
  adds(report);
});

test("a habit that is not begun follows one they keep", () => {
  const { bible: _, ...others } = FULL;
  const tracker = person(() => day(others));
  const report = studyPattern(tracker, TODAY);
  assert.deepEqual([found(tracker, "bible").struggle, report.focus, partsOf(report, "bible")], ["skipped", "bible", [2, 0, 1]]);
  assert.match(report.suggestions[0].advice, /right after Prayer/);
  assert.equal(report.suggestions[0].seen, "Finished on 0 of the last 7 days, and 0 of the last 28.");
  adds(report);
});

test("a habit left until late starts in the morning, and one bad weekday is named", () => {
  const late = person((_, index) => day({ ...FULL, books: index % 3 ? 4 : 10 }, { hours: { books: 22 } }));
  assert.deepEqual([found(late, "books").struggle, partsOf(studyPattern(late, TODAY), "books")], ["late", [5, 0, 5]]);
  const saturdays = person((item) => day(new Date(`${item}T12:00:00Z`).getUTCDay() === 6 ? { ...FULL, prayer: 0 } : FULL));
  const { struggle, weakDay, standing } = found(saturdays, "prayer");
  assert.deepEqual([struggle, weakDay, standing], ["weekday", 5, "strong"]);
  assert.match(studyPattern(saturdays, TODAY).suggestions[0].advice, /^Saturday/);
});

test("the last week can show a new struggle, and the worst comes first", () => {
  const tracker = person((_, index) => day(index < 7 ? { ...FULL, bible: 0, books: 0 } : { ...FULL, books: 0 }));
  const report = studyPattern(tracker, TODAY);
  assert.equal(found(tracker, "bible").standing, "struggling");
  assert.deepEqual([report.focus, report.suggestions[0].key], ["books", "books"]);
  adds(report);
});

test("someone who keeps everything is asked to grow, and weekly habits get a day", () => {
  const tracker = person((item) => day({ ...FULL, prayer: 50, ...(new Date(`${item}T12:00:00Z`).getUTCDay() === 5 ? { giving: 1, saving: 1, investing: 1 } : {}) }));
  const report = studyPattern(tracker, TODAY);
  assert.deepEqual(report.suggestions.map(({ key }) => key), ["prayer"]);
  assert.match(report.suggestions[0].advice, /from 30 to 35 minutes/);
  assert.deepEqual(report.week.map(({ weekday }) => weekday), [4, 4, 4]);
  const never = studyPattern(person(() => day(FULL)), TODAY);
  assert.deepEqual(never.suggestions.map(({ key }) => key), ["giving", "saving", "investing"]);
  assert.match(never.suggestions[0].advice, /Sunday is a good day/);
});

test("days a leader restored are not held against anyone", () => {
  const tracker = person((_, index) => day(index === 0 ? {} : FULL, index === 0 ? { review: "I was ill", verdict: "cleared" } : {}));
  assert.deepEqual(found(tracker, "prayer").week, { done: 6, of: 6 });
});
