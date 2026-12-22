/* Checks how reading is shared over days and how habits are counted. Needs no database: node --test tests/reading-and-habits.test.mjs */
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve: (name, context, next) => next(name.startsWith("@/") ? new URL(`../src/${name.slice(2)}.ts`, import.meta.url).href : name, context),
});
const { describeReading, finishDay, planChapters, planDays, planStatus } = await import("../src/lib/readingPlans.ts");
const { addDays, daysBetween, weekStart } = await import("../src/lib/dates.ts");
const { autoCount, DEFAULT_HABITS, dayShare, habitStreak, isHabitDone, MORE_HABITS } = await import("../src/lib/habits.ts");

const START = "2027-01-01";
const bible = (scope, end, extra = {}) => ({
  kind: "bible", scope, books: [], total: planChapters(scope, extra.books).length, position: 0,
  start_day: START, end_day: end, anchor: { day: START, position: 0 }, day_start: null, ...extra,
});
const sizes = (days) => days.map((day) => day.to - day.from);

test("every length covers everything once and ends on the finish date", () => {
  for (const scope of ["whole", "together", "new", "gospels", "psalms-proverbs"]) {
    for (const [count, unit] of [[1, "days"], [2, "weeks"], [1, "months"], [6, "months"], [1, "years"], [3, "years"]]) {
      const plan = bible(scope, finishDay(START, count, unit));
      const days = planDays(plan, START);
      assert.equal(days.length, daysBetween(START, plan.end_day) + 1);
      assert.equal(days.at(-1).day, plan.end_day);
      assert.equal(days.at(-1).to, plan.total);
      assert.ok(days.every((day, i) => day.from === (days[i - 1]?.to ?? 0)));
      assert.ok(days[0].to > 0);
      if (plan.total >= days.length) assert.ok(sizes(days).every((size) => size > 0));
    }
  }
});

test("a year of the whole Bible gives days of similar length", () => {
  const chapters = planChapters("whole");
  const verses = planDays(bible("whole", "2027-12-31"), START).map((day) => chapters.slice(day.from, day.to).reduce((sum, c) => sum + c.verses, 0));
  assert.equal(verses.length, 365);
  assert.ok(Math.max(...verses) <= 185, `${Math.max(...verses)}`);
  assert.ok(verses.filter((n) => n > 50 && n < 125).length > 330);
});

test("months and years end on the right day", () => {
  assert.equal(finishDay("2027-01-01", 1, "years"), "2027-12-31");
  assert.equal(finishDay("2027-01-31", 1, "months"), "2027-02-27");
  assert.equal(finishDay("2028-02-29", 1, "years"), "2029-02-27");
  assert.equal(finishDay("2026-12-22", 30, "days"), "2027-01-20");
  assert.equal(weekStart("2026-12-27"), "2026-12-21");
});

test("reading today keeps today's part the same, and missed days are shared out", () => {
  const plan = bible("whole", "2027-12-31");
  const [first, second] = planDays(plan, START);
  const midway = { ...plan, position: 1, day_start: { day: START, position: 0 } };
  assert.deepEqual(planDays(midway, START)[0], first);
  assert.equal(planStatus(midway, START, first), "reading");
  const done = { ...midway, position: first.to };
  assert.equal(planStatus(done, START, planDays(done, START)[0]), "done-today");
  assert.deepEqual(planDays(done, "2027-01-02")[0], second);

  const late = planDays(done, "2027-03-01");
  assert.equal(late[0].from, first.to);
  assert.equal(late.at(-1).day, "2027-12-31");
  assert.equal(late.at(-1).to, plan.total);
  assert.ok(Math.max(...sizes(late)) < 20);

  const over = planDays(done, "2028-01-05");
  assert.equal(planStatus(done, "2028-01-05", over[0]), "late");
  assert.equal(over.at(-1).to, plan.total);
  assert.equal(planStatus(plan, "2026-12-25", planDays(plan, "2026-12-25")[0]), "waiting");
  assert.equal(planStatus({ ...plan, position: plan.total }, START, undefined), "finished");
});

test("a short book over a long time has days off", () => {
  const plan = bible("custom", addDays(START, 9), { books: ["ruth"] });
  assert.deepEqual(sizes(planDays(plan, START)), [1, 0, 1, 0, 0, 1, 0, 1, 0, 0]);
});

test("readings are described by book", () => {
  const plan = bible("whole", "2027-12-31");
  assert.equal(describeReading(plan, 48, 51), "Genesis 49 to 50, Exodus 1");
  assert.equal(describeReading({ kind: "book", total: 90 }, 10, 20), "Pages 11 to 20");
  assert.equal(planChapters("letters").at(-1).book.id, "jude");
  assert.equal(planChapters("old").length + planChapters("new").length, 1189);
});

const day = (counts = {}, extra = {}) => ({ counts, plans: {}, walk: [], goals: {}, ...extra });
const [bibleHabit, , prayer, confession] = DEFAULT_HABITS;

test("reading plans and the Daily Walk count without being entered again", () => {
  const today = day({ bible: 1 }, { plans: { a: { habit: "bible", count: 3 }, b: { habit: "books", count: 12 } }, walk: ["confess"] });
  assert.equal(autoCount(today, bibleHabit), 3);
  assert.equal(autoCount(today, confession), 1);
  assert.equal(autoCount(today, prayer), 0);
  assert.equal(autoCount(today, { ...confession, unit: "minutes" }), 0);
  assert.equal(dayShare({ habits: DEFAULT_HABITS, days: { [START]: today } }, START), 0.75);
});

test("a new goal does not break an old streak", () => {
  const old = { goals: { bible: { unit: "chapters", goal: 1 } } };
  const tracker = { habits: [{ ...bibleHabit, goal: 5 }], days: { "2026-12-30": day({ bible: 1 }, old), "2026-12-31": day({ bible: 2 }, old) } };
  assert.equal(habitStreak(tracker, tracker.habits[0], START), 2);
  assert.equal(isHabitDone(tracker, tracker.habits[0], START), false);
});

test("weekly habits count over the whole week", () => {
  const fasting = { ...MORE_HABITS.find((habit) => habit.key === "fasting"), goal: 2 };
  const tracker = { habits: [fasting], days: { "2026-12-14": day({ fasting: 1 }), "2026-12-20": day({ fasting: 1 }), "2026-12-21": day({ fasting: 1 }) } };
  assert.equal(habitStreak(tracker, fasting, "2026-12-22"), 1);
  tracker.days["2026-12-22"] = day({ fasting: 1 });
  assert.equal(habitStreak(tracker, fasting, "2026-12-22"), 2);
});
