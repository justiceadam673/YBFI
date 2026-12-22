/* Checks how the AI's transcripts become paragraphs with times. Needs no database: node --test tests/transcript.test.mjs */
import assert from "node:assert/strict";
import { test } from "node:test";
import { rankByQuestion } from "../src/lib/ranking.ts";
import { readClock } from "../src/lib/teachings.ts";
import { fromLines, fromWords } from "../src/lib/transcript.ts";

test("words become paragraphs that start at the right second and end with a sentence", () => {
  const words = Array.from({ length: 100 }, (_, i) => ({ word: i % 10 === 9 ? `end${i}.` : `word${i}`, startOffset: `${i}.5s` }));
  const paragraphs = fromWords(words, 300);
  assert.deepEqual(paragraphs.map((p) => p.at), [300, 350]);
  assert.ok(paragraphs[0].text.endsWith("end49."));
  assert.equal(paragraphs.map((p) => p.text).join(" ").split(" ").length, 100);
});

test("lines with times that can't be true are refused", () => {
  assert.deepEqual(fromLines("[00:00] Good morning.\n[00:50] Faith is\nthe key.\n[02:00] (music)", 600, 300), [{ at: 600, text: "Good morning." }, { at: 650, text: "Faith is the key." }]);
  assert.equal(fromLines("[00:00] One.\n[06:40] Two.", 0, 300), null);
  assert.equal(fromLines("[03:00] One.\n[01:00] Two.", 0, 300), null);
  assert.equal(fromLines(`[00:00] ${"made up ".repeat(2000)}`, 0, 300), null);
});

test("music and silence give no text", () => {
  assert.deepEqual(fromLines("[00:00] (music)", 0, 300), []);
  assert.deepEqual(fromWords([], 0), []);
  assert.deepEqual(fromWords("the earth ".repeat(20).trim().split(" ").map((word, i) => ({ word, startOffset: `${i}s` })), 0), []);
});

test("times an admin types are understood", () => {
  assert.equal(readClock("12:30"), 750);
  assert.equal(readClock("1:05:20"), 3920);
  for (const wrong of ["", "soon", "12:75", "-1:00"]) assert.equal(readClock(wrong), null, wrong);
});

test("the message that fits the question comes first", () => {
  const items = ["Giving opens doors and builds the church", "Prayer changes the church", "Faith comes by hearing in the church"];
  assert.equal(rankByQuestion(items, "How should I be praying?", (x) => x)[0], items[1]);
  assert.deepEqual(rankByQuestion(items, "Hello", (x) => x), items);
});
