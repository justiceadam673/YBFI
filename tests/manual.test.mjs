/* Checks how the text of a teaching is read and how chapters open. Needs no database: node --test tests/manual.test.mjs */
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve: (name, context, next) => next(name.startsWith("@/") ? new URL(`../src/${name.slice(2)}.ts`, import.meta.url).href : name, context),
});
const { openInOrder, readTranscript, writeTranscript } = await import("../src/lib/manual.ts");

test("corrected text comes back exactly as it was saved", () => {
  const paragraphs = [{ at: null, text: "Welcome." }, { at: 0, text: "First." }, { at: 760, text: "Second, at length." }, { at: 3725, text: "After an hour." }];
  assert.deepEqual(readTranscript(writeTranscript(paragraphs)), paragraphs);
});

test("plain text, wrapped lines and Windows line ends are read", () => {
  assert.deepEqual(readTranscript("One line\r\nand more\r\n\r\n\r\n[1:05] Next\r\nline\r\n"), [{ at: null, text: "One line and more" }, { at: 65, text: "Next line" }]);
  assert.deepEqual(readTranscript(" \n\n "), []);
});

test("phrases straight from transcription are joined into paragraphs", () => {
  const text = Array.from({ length: 40 }, (_, n) => `[000:${String(n * 5).padStart(2, "0")}] phrase ${n}.`).slice(0, 12).join("\n");
  const joined = readTranscript(text);
  assert.deepEqual(joined.map((item) => item.at), [0, 45]);
  assert.equal(joined.map((item) => item.text).join(" ").split("phrase").length - 1, 12);
  assert.deepEqual(readTranscript("[0:00] before the song\n[5:00] after the song").map((item) => item.at), [0, 300]);
});

test("chapters open one after another within their own subject", () => {
  const chapter = (id, subject, reported = false) => ({ id, subject, reported });
  const open = openInOrder([chapter("w1", "Wealth", true), chapter("w2", "Wealth"), chapter("m1", "Ministry"), chapter("m2", "Ministry"), chapter("w3", "Wealth"), chapter("m3", "Ministry", true)]);
  assert.deepEqual(open.map(({ id, number, open }) => [id, number, open]), [["m1", 1, true], ["m2", 2, false], ["m3", 3, true], ["w1", 4, true], ["w2", 5, true], ["w3", 6, false]]);
});
