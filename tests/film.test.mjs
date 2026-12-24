/* Checks how the video maker lays out a film and cuts recordings. Needs no database: node --test tests/film.test.mjs */
import assert from "node:assert/strict";
import { test } from "node:test";
import { cutLines, layOut, lineAt, linesFromWords, timeLines } from "../src/lib/film.ts";
import { cutAtPauses, gainTo, levelsOf, pauseBetween } from "../src/lib/filmCut.ts";

const photo = (id, words = "") => ({ id, ratio: 1, focus: { x: 0.5, y: 0.5 }, words });
const clip = (id, seconds) => ({ id, title: id, speaker: "", seconds, lines: [] });
const plan = (photos, clips = [], bar = 2.5) => ({ title: "T", subtitle: "", ending: "E", photos, clips, bar });
const RATE = 8000;
/** Speech is noise here, and a pause is silence. */
const speech = (seconds, pauses) => new Float32Array(seconds * RATE).map((_, i) => (pauses.some(([from, to]) => i / RATE >= from && i / RATE < to) ? 0 : Math.sin(i * 0.7) * 0.3));

test("scenes follow each other without gaps and change on a bar", () => {
  for (const bar of [240 / 60, 240 / 72, 2.5, 240 / 108]) {
    const film = layOut(plan([photo("a"), photo("b", "Grow"), photo("c")], [clip("x", 14.2), clip("y", 31)], bar));
    film.scenes.forEach((scene, i) => {
      assert.ok(Math.abs(scene.start - (film.scenes[i - 1]?.end ?? 0)) < 1e-9);
      assert.ok(scene.end > scene.start);
      assert.ok(Math.abs(scene.start / bar - Math.round(scene.start / bar)) < 1e-6);
    });
    assert.equal(film.scenes[0].kind, "opening");
    assert.equal(film.scenes.at(-1).kind, "ending");
    assert.equal(film.seconds, film.scenes.at(-1).end);
  }
});

test("each voice is spoken inside its own scenes and never over another", () => {
  const film = layOut(plan([photo("a")], [clip("x", 5), clip("y", 60), clip("z", 12)]));
  for (const { clip: n, start, end } of film.voices) {
    const scenes = film.scenes.filter((scene) => scene.kind === "voice" && scene.clip === n);
    assert.ok(start >= scenes[0].start && end <= scenes.at(-1).end);
  }
  assert.ok(film.voices.every((voice, i) => !i || voice.start > film.voices[i - 1].end));
});

test("every picture with words gets its own moment, and every picture is used", () => {
  const photos = [photo("a", "One"), photo("b"), photo("c", "Two"), photo("d"), photo("e", "Three")];
  const film = layOut(plan(photos, [clip("x", 20), clip("y", 20)]));
  assert.deepEqual(film.scenes.filter((scene) => scene.kind === "photo").map((scene) => scene.words), ["One", "Two", "Three"]);
  assert.deepEqual(new Set(film.scenes.map((scene) => scene.photo.id)), new Set(["a", "b", "c", "d", "e"]));
  assert.equal(layOut(plan(photos)).scenes.filter((scene) => scene.kind === "photo").length, 5);
});

test("a film without any picture can still be laid out", () => {
  assert.ok(layOut(plan([], [clip("x", 10)])).seconds > 10);
  assert.ok(layOut(plan([])).scenes.length === 2);
});

test("spoken text is cut into short lines that keep every word", () => {
  const text = "Faith comes by hearing. And hearing by the word of God, so keep the word before your eyes and in the middle of your heart.";
  const lines = cutLines(text);
  assert.equal(lines.join(" "), text);
  assert.equal(lines[0], "Faith comes by hearing.");
  assert.ok(lines.every((line) => line.length <= 46));
});

test("lines keep the times that were heard when only the wording changes", () => {
  const heard = [{ at: 0.4, text: "Fate comes" }, { at: 3.1, text: "by hearing" }];
  assert.deepEqual(timeLines("Faith comes\nby hearing", 10, heard).map((line) => line.at), [0.4, 3.1]);
  const fresh = timeLines("One two three. Four five six. Seven.", 9);
  assert.equal(fresh[0].at, 0);
  assert.ok(fresh.every((line, i) => !i || line.at > fresh[i - 1].at) && fresh.at(-1).at < 9);
  assert.deepEqual(timeLines("  ", 9), []);
});

test("words with times become lines that start at a new sentence or after a pause", () => {
  const lines = linesFromWords([["God", 0], ["is", 0.3], ["good.", 0.6], ["All", 1.2], ["the", 1.4], ["time", 4]].map(([text, at]) => ({ text, at })));
  assert.deepEqual(lines, [{ at: 0, text: "God is good." }, { at: 1.2, text: "All the" }, { at: 4, text: "time" }]);
  const shown = lineAt({ lines, seconds: 6 }, 2);
  assert.equal(shown.text, "All the");
  assert.equal(shown.until, 4);
  assert.equal(lineAt({ lines: [{ at: 1, text: "x" }], seconds: 3 }, 0.5), null);
});

test("a clip begins and ends in a pause", () => {
  const sound = speech(20, [[0.8, 1.2], [15.6, 16.1]]);
  const found = pauseBetween(sound, RATE, 14, 19);
  assert.ok(found > 15.6 && found < 16.1);
  const { from, samples } = cutAtPauses(sound, RATE, 1.2, 14, 60);
  assert.ok(from > 0.8 && from < 1.2);
  const end = from + samples.length / RATE;
  assert.ok(end > 15.6 && end < 16.1);
});

test("a clip at the end of a recording takes what is left", () => {
  const { samples } = cutAtPauses(speech(6, []), RATE, 1.2, 20, 60);
  assert.ok(samples.length / RATE > 4);
});

test("loudness is measured without the pauses", () => {
  const sound = speech(10, [[0, 5]]);
  const levels = levelsOf(sound, RATE);
  assert.equal(levels.length, 200);
  assert.ok(levels[10] === 0 && levels[150] > 0.9);
  const gain = gainTo(sound, RATE, 0.1);
  assert.ok(Math.abs(gain - 0.1 / (0.3 / Math.SQRT2)) < 0.02);
  assert.equal(gainTo(new Float32Array(RATE), RATE, 0.1), 1);
});
