/* Checks how reading is shared over days and how habits are counted. Needs no database: node --test tests/reading-and-habits.test.mjs */
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve: (name, context, next) => next(name.startsWith("@/") ? new URL(`../src/${name.slice(2)}.ts`, import.meta.url).href : name, context),
});
const { describeReading, finishDay, finishesToday, longestPlan, planChapters, planDays, planStatus } = await import("../src/lib/readingPlans.ts");
const { lastDay, roundOn } = await import("../src/lib/challenges.ts");
const { addDays, daysBetween, weekStart } = await import("../src/lib/dates.ts");
const { autoCount, clearedDays, CORE_HABITS, dayShare, inStreak, periodCount, dayToAnswerFor, fullDays, habitStreak, isEasier, isHabitDone, missedRun, MORE_HABITS, pastSeasons, rankAt, restoredDays, resetFrom, seasonToLaunch, streakBefore, STREAKS_FROM, withCore } = await import("../src/lib/habits.ts");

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

test("every order of the whole Bible has each chapter once, and the sections make up the Bible", () => {
  const names = (scope) => planChapters(scope).map(({ book, chapter }) => `${book.id} ${chapter}`).sort();
  for (const scope of ["chronological", "sections", "together"]) assert.deepEqual(names(scope), names("whole"), scope);
  assert.deepEqual(["law", "history", "wisdom", "prophets", "gospels", "acts", "letters", "revelation"].flatMap(names).sort(), names("whole"));
  assert.deepEqual([planChapters("proverbs").length, planChapters("psalms").length], [31, 150]);
  // In any two months of a year, every section is read.
  const parts = new Set(planChapters("sections").slice(0, 200).map(({ book }) => book.id));
  for (const id of ["genesis", "joshua", "job", "isaiah", "matthew", "acts", "romans", "revelation"]) assert.ok(parts.has(id), id);
});

test("a monthly challenge starts again each month, and Proverbs is a chapter a day", () => {
  const proverbs = { start_day: START, months: 3, monthly: true };
  assert.deepEqual(roundOn(proverbs, "2026-12-25"), { round: 0, start_day: START, end_day: "2027-01-31" });
  assert.deepEqual(roundOn(proverbs, "2027-02-01"), { round: 1, start_day: "2027-02-01", end_day: "2027-02-28" });
  assert.deepEqual([roundOn(proverbs, "2027-03-31").round, roundOn(proverbs, "2027-04-01"), lastDay(proverbs)], [2, null, "2027-03-31"]);
  assert.deepEqual(roundOn({ ...proverbs, monthly: false }, "2027-03-05"), { round: 0, start_day: START, end_day: "2027-03-31" });
  const late = { start_day: "2027-01-31", months: 3, monthly: true };
  assert.deepEqual([roundOn(late, "2027-02-27").end_day, roundOn(late, "2027-02-28").start_day], ["2027-02-27", "2027-02-28"]);
  assert.ok(sizes(planDays(bible("proverbs", "2027-01-31"), START)).every((size) => size === 1));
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

const day = (counts = {}, extra = {}) => ({ counts, plans: {}, walk: [], money: {}, review: null, goals: {}, ...extra });
const [bibleHabit, prayer, confession] = CORE_HABITS;
const giving = CORE_HABITS.find((habit) => habit.key === "giving");

test("reading plans and the Daily Walk count without being entered again", () => {
  const today = day({ bible: 1 }, { plans: { a: { habit: "bible", count: 3 }, b: { habit: "books", count: 12 } }, walk: ["confess"] });
  assert.equal(autoCount(today, bibleHabit), 3);
  assert.equal(autoCount(today, confession), 3, "the Daily Walk confession is said three times");
  assert.equal(autoCount(today, prayer), 0);
  assert.equal(autoCount(today, { ...confession, unit: "minutes" }), 0);
  assert.equal(autoCount(day({}, { money: { giving: 2 } }), giving), 2);
  // Bible and book reading are done; prayer, confession and building are not.
  assert.equal(dayShare({ habits: CORE_HABITS, days: { [START]: today } }, START), 0.4);
});

test("a new goal does not break an old streak", () => {
  const old = { goals: { bible: { unit: "chapters", goal: 1 } } };
  const tracker = { habits: [{ ...bibleHabit, goal: 5 }], days: { "2026-12-30": day({ bible: 1 }, old), "2026-12-31": day({ bible: 2 }, old) } };
  assert.equal(habitStreak(tracker, tracker.habits[0], START), 2);
  assert.equal(isHabitDone(tracker, tracker.habits[0], START), false);
});

test("weekly habits count over the whole week", () => {
  const fasting = { ...MORE_HABITS.find((habit) => habit.key === "fasting"), goal: 2 };
  const tracker = { habits: [fasting], days: { "2027-01-04": day({ fasting: 1 }), "2027-01-10": day({ fasting: 1 }), "2027-01-11": day({ fasting: 1 }) } };
  assert.equal(habitStreak(tracker, fasting, "2027-01-12"), 1);
  tracker.days["2027-01-12"] = day({ fasting: 1 });
  assert.equal(habitStreak(tracker, fasting, "2027-01-12"), 2);
});

test("core habits stay, and only easier changes count as easier", () => {
  const start = withCore([]);
  assert.deepEqual(withCore([{ ...prayer, goal: 5 }]), start);
  assert.equal(withCore([{ ...prayer, goal: 90 }])[1].goal, 90);
  // The super admin can set another least goal for one member.
  assert.deepEqual([5, 90].map((goal) => withCore([{ ...prayer, goal }], { prayer: 10 })[1].goal), [10, 90]);
  const extra = MORE_HABITS[0];
  assert.equal(isEasier(start, [...start, extra]), false);
  assert.equal(isEasier([...start, extra], start), true);
  assert.equal(isEasier(start, start.map((habit) => ({ ...habit, goal: habit.goal + 1 }))), false);
  assert.equal(isEasier(start.map((habit) => ({ ...habit, goal: habit.goal + 1 })), start), true);
});

test("one missed day takes the count back to zero and must be answered for", () => {
  const full = () => day({ bible: 3, prayer: 30, confession: 6, books: 10, building: 60 });
  const tracker = { commitment: { signed_day: "2026-12-29" }, habits: CORE_HABITS, days: { "2026-12-29": full(), "2026-12-30": full(), "2026-12-31": full() } };
  assert.equal(fullDays(tracker, START), 3);
  assert.equal(dayToAnswerFor(tracker, START), null);
  tracker.days["2026-12-31"].counts.prayer = 10;
  assert.equal(fullDays(tracker, START), 0);
  assert.equal(dayToAnswerFor(tracker, START), "2026-12-31");
  tracker.days["2026-12-31"].review = "I slept too late";
  assert.equal(dayToAnswerFor(tracker, START), null);
  assert.equal(dayToAnswerFor({ ...tracker, commitment: { signed_day: START } }, START), null);
  assert.deepEqual([rankAt(20).rank.name, rankAt(21).rank.name, rankAt(400).next], ["Faithful", "Disciplined", null]);
});

test("a missed day takes the streak to zero, and the reason opens the next one", () => {
  const full = () => day({ bible: 3, prayer: 30, confession: 6, books: 10, building: 60 });
  const missed = (verdict, decided_on) => ({ ...day({ bible: 3 }), review: verdict === undefined ? null : "I slept too late", verdict, decided_on });
  const days = { "2026-12-28": full(), "2026-12-29": full(), "2026-12-30": full(), "2026-12-31": missed() };
  const tracker = { commitment: { signed_day: "2026-12-28" }, habits: CORE_HABITS, days };
  const on = (extra) => ({ ...tracker, days: { ...days, ...extra } });
  assert.equal(fullDays(tracker, "2026-12-30"), 3);

  // The streak is gone before anything is written, and the reason does not bring it back.
  assert.deepEqual([fullDays(tracker, START), dayToAnswerFor(tracker, START)], [0, "2026-12-31"]);
  const reset = on({ "2026-12-31": missed("reset") });
  assert.deepEqual([fullDays(reset, START), dayToAnswerFor(reset, START), restoredDays(reset, "2026-12-31", START)], [0, null, 3]);
  assert.equal(fullDays({ ...reset, days: { ...reset.days, [START]: full() } }, "2027-01-02"), 1);

  // The super admin can still give it back. The missed day adds nothing.
  const restored = on({ "2026-12-31": missed("restored") });
  assert.deepEqual([fullDays(restored, START), habitStreak(restored, prayer, START), habitStreak(restored, bibleHabit, START)], [3, 3, 4]);
  assert.equal(fullDays({ ...restored, days: { ...restored.days, [START]: full() } }, START), 4);
  assert.equal(dayToAnswerFor(restored, "2027-01-02"), START, "the next day has the usual rules");
  const cleared = on({ "2026-12-31": missed("cleared") });
  assert.deepEqual([fullDays(cleared, START), dayShare(cleared, "2026-12-31")], [3, 0.2]);
  assert.deepEqual([[...clearedDays(cleared, START)], [...clearedDays(restored, START)]], [["2026-12-31"], []]);
  // Earlier decisions came some days later, and the days in between are passed over.
  assert.equal(fullDays(on({ "2026-12-31": missed("restored", "2027-01-03") }), "2027-01-03"), 3);

  // Restoring covers the missed days before it that nobody asked about, but never one that was reset.
  const away = { ...tracker, days: { "2026-12-28": full(), "2026-12-31": missed("restored") } };
  assert.deepEqual([missedRun(away, "2026-12-31").length, fullDays(away, START)], [3, 1]);
  assert.equal(fullDays(on({ "2026-12-31": missed("reset"), [START]: missed("restored") }), "2027-01-02"), 0);
});

test("a leader can restore the last streak or reset it", () => {
  const full = () => day({ bible: 3, prayer: 30, confession: 6, books: 10, building: 60 });
  const reset = () => ({ ...day({ bible: 3 }), review: "I slept too late", verdict: "reset" });
  const of = (days, extra = {}) => ({ commitment: { signed_day: "2027-01-01" }, habits: CORE_HABITS, days: Object.fromEntries(days.map((item, index) => [addDays(START, index), item])), ...extra });

  // Three full days, one missed, and one full day since.
  const missed = of([full(), full(), full(), reset(), full()]);
  assert.deepEqual([fullDays(missed, "2027-01-06"), streakBefore(missed, "2027-01-06")], [1, { streak: 4, days: ["2027-01-04"], resets: [] }]);
  // Several missed days in a row come back together, but not a streak lost longer ago.
  assert.deepEqual(streakBefore(of([full(), reset(), full(), full(), reset(), reset()]), "2027-01-07"), { streak: 2, days: ["2027-01-06", "2027-01-05"], resets: [] });
  // Yesterday was missed and nothing is written yet, or there was no streak.
  assert.equal(streakBefore(of([full(), full()]), "2027-01-04"), null);
  assert.equal(streakBefore(of([reset()]), "2027-01-02"), null);
  assert.equal(streakBefore(of([full(), full()]), "2027-01-03"), null);

  // A leader's reset leaves zero even when today is finished, and undoing it brings back that streak only.
  const days = [full(), reset(), full(), full()];
  assert.deepEqual([resetFrom(of(days), "2027-01-04"), resetFrom(of(days), "2027-01-05")], ["2027-01-05", "2027-01-05"]);
  const zero = of(days, { streak_resets: ["2027-01-05"] });
  assert.deepEqual([fullDays(zero, "2027-01-04"), fullDays(zero, "2027-01-05"), habitStreak(zero, prayer, "2027-01-05")], [0, 0, 0]);
  assert.deepEqual(streakBefore(zero, "2027-01-05"), { streak: 2, days: [], resets: [] });
  const twice = of([full(), full(), full()], { streak_resets: ["2027-01-02", "2027-01-04"] });
  assert.deepEqual(streakBefore(twice, "2027-01-04"), { streak: 2, days: [], resets: ["2027-01-02"] });
});

test("everyone's streak started again on the day the super admin chose", () => {
  const full = () => day({ bible: 3, prayer: 30, confession: 6, books: 10, building: 60 });
  const before = addDays(STREAKS_FROM, -1);
  const tracker = { commitment: { signed_day: addDays(STREAKS_FROM, -5) }, habits: CORE_HABITS, days: Object.fromEntries([-3, -2, -1].map((back) => [addDays(STREAKS_FROM, back), full()])) };
  assert.deepEqual([fullDays(tracker, STREAKS_FROM), habitStreak(tracker, prayer, STREAKS_FROM), dayShare(tracker, before)], [0, 0, 1], "records stay");
  assert.equal(fullDays({ ...tracker, days: { ...tracker.days, [STREAKS_FROM]: full() } }, STREAKS_FROM), 1);
  // Not even a restored day brings back what was before.
  assert.equal(fullDays({ ...tracker, days: { ...tracker.days, [before]: { ...day({}), review: "I slept", verdict: "restored" } } }, STREAKS_FROM), 0);
});

test("a new season starts every streak again and keeps the old one", () => {
  const full = () => day({ bible: 3, prayer: 30, confession: 6, books: 10, building: 60, giving: 1 });
  const season = { id: "s1", name: "Increase", start_day: START };
  const days = Object.fromEntries(["2026-12-25", "2026-12-26", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31"].map((key) => [key, full()]));
  const tracker = { commitment: { signed_day: "2026-12-25" }, habits: CORE_HABITS, days, seasons: [season], launched: null };
  assert.deepEqual([fullDays(tracker, "2026-12-31"), seasonToLaunch(tracker, "2026-12-31"), pastSeasons(tracker, "2026-12-31")], [4, null, []], "nothing changes before the day");

  assert.deepEqual([fullDays(tracker, START), habitStreak(tracker, prayer, START), seasonToLaunch(tracker, START)], [0, 0, season]);
  const giving = CORE_HABITS.find((habit) => habit.key === "giving");
  assert.equal(habitStreak(tracker, giving, START), 1, "the week that is under way still counts");
  assert.deepEqual(pastSeasons(tracker, START), [{ id: "before", name: "Before Increase", from: "2026-12-25", to: "2026-12-31", full: 6, best: 4 }]);
  assert.equal(seasonToLaunch({ ...tracker, launched: "s1" }, START), null);
  assert.equal(seasonToLaunch({ ...tracker, commitment: { signed_day: START } }, START), null, "signing is a start of its own");
  assert.equal(fullDays({ ...tracker, days: { ...days, [START]: full() } }, "2027-01-02"), 1);

  // Nobody answers for the last day of the old season.
  const behind = { ...tracker, days: { ...days, "2026-12-31": day({}) } };
  assert.equal(dayToAnswerFor(behind, START), null);
  assert.equal(dayToAnswerFor(behind, "2027-01-02"), START, "the new season has the usual rules");

  const next = { id: "s2", name: "Harvest", start_day: "2027-01-03" };
  const later = pastSeasons({ ...tracker, seasons: [season, next], days: { ...days, [START]: full() } }, "2027-01-03");
  assert.deepEqual(later.map(({ name, best, to }) => [name, best, to]), [["Increase", 1, "2027-01-02"], ["Before Increase", 4, "2026-12-31"]]);
});

test("a finished plan day is enough, and finishing it asks for a note", () => {
  const plan = bible("whole", "2027-12-31");
  const { to } = planDays(plan, START)[0];
  assert.equal(finishesToday(plan, START, to), true);
  assert.equal(finishesToday(plan, START, to - 1), false);
  assert.equal(finishesToday({ ...plan, position: to, day_start: { day: START, position: 0 } }, START, to + 1), false);
  const tracker = { habits: CORE_HABITS, days: { [START]: day({}, { plans: { a: { habit: "bible", count: 2, done: true } } }) } };
  assert.equal(isHabitDone(tracker, bibleHabit, START), true);
  assert.deepEqual([longestPlan("bible", 1189), longestPlan("bible", 2), longestPlan("book", 160)], [396, 1, 16]);
});

test("income, giving, saving and investing never touch the daily streak, however often they are kept", () => {
  const money = ["income", "giving", "saving", "investing"];
  const daily = withCore(CORE_HABITS.map((habit) => (money.includes(habit.key) ? { ...habit, every: "day" } : habit)));
  assert.deepEqual(daily.filter((habit) => money.includes(habit.key)).map((habit) => habit.every), ["day", "day", "day", "day"], "each person chooses how often");
  assert.ok(daily.every((habit) => !money.includes(habit.key) || !inStreak(habit)));
  const rest = { bible: 3, prayer: 30, confession: 6, books: 10, building: 60 };
  const tracker = { commitment: { signed_day: "2027-01-01" }, habits: daily, seasons: [], days: { "2027-01-04": day(rest), "2027-01-05": day(rest) } };
  assert.equal(dayShare(tracker, "2027-01-05"), 1, "nothing given, saved or earned, and the day is still full");
  assert.equal(fullDays(tracker, "2027-01-05"), 2);
  assert.equal(dayToAnswerFor(tracker, "2027-01-06"), null);
  // The others still take it to zero.
  tracker.days["2027-01-06"] = day({ ...rest, confession: 5 });
  assert.equal(dayShare(tracker, "2027-01-06") < 1, true);
  assert.equal(dayToAnswerFor(tracker, "2027-01-07"), "2027-01-06");
});

test("monthly habits count over the whole month, and changing how often money is kept is not making it easier", () => {
  const income = CORE_HABITS.find((habit) => habit.key === "income");
  assert.equal(income.every, "month");
  const tracker = { habits: [income], seasons: [], days: { "2027-01-03": day({}, { money: { income: 1 } }), "2027-02-27": day({ income: 1 }), "2027-03-02": day({ income: 1 }) } };
  assert.equal(periodCount(tracker, income, "2027-01-31"), 1);
  assert.equal(isHabitDone(tracker, income, "2027-01-20"), true);
  assert.equal(habitStreak(tracker, income, "2027-03-10"), 3, "January, February and March");
  assert.equal(habitStreak(tracker, income, "2027-04-10"), 3, "April is under way");
  assert.equal(habitStreak(tracker, income, "2027-05-01"), 0, "April was missed");
  const giving = CORE_HABITS.find((habit) => habit.key === "giving");
  assert.equal(isEasier([giving], [{ ...giving, every: "month" }]), false);
  assert.equal(isEasier([prayer], [{ ...prayer, every: "week" }]), true);
});
