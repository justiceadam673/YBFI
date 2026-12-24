/* Checks the songs that the generator writes. Needs no database: node --test tests/compose.test.mjs */
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { BAND, DRUM_SLOT, DRUMS } from "../src/lib/band.ts";
import { compose, FEELINGS } from "../src/lib/compose.ts";
import { afterClick, BAND_RATE, mixScore } from "../src/lib/songMix.ts";

const all = FEELINGS.flatMap(({ key }) => Array.from({ length: 60 }, (_, seed) => compose(key, seed * 7919)));

test("every seed gives another song, and the same seed gives the same one", () => {
  assert.equal(new Set(all.map((song) => JSON.stringify(song.layers))).size, all.length);
  assert.deepEqual(compose("glad", 5), compose("glad", 5));
});

test("every note can be played by an instrument that was recorded", () => {
  for (const name of [...Object.keys(BAND), "drums"]) assert.ok(existsSync(new URL(`../public/audio/band/${name}.mp3`, import.meta.url)), name);
  for (const song of all) {
    for (const [name, notes] of Object.entries(song.layers)) {
      for (const { at, pitch, length, loud } of notes) {
        assert.ok(at >= 0 && at < song.bars * 4 && length > 0 && loud >= 20 && loud <= 127);
        if (name in DRUMS) continue;
        const { low, step, count } = BAND[name];
        assert.ok(pitch >= low - 5 && pitch <= low + step * (count - 1) + 5, `${name} ${pitch}`);
      }
    }
  }
});

test("a song keeps to one key", () => {
  for (const song of all) {
    const heard = new Set(Object.entries(song.layers).flatMap(([name, notes]) => (name in DRUMS ? [] : notes.map((note) => note.pitch % 12))));
    assert.ok(heard.size <= 7, `${song.name}: ${heard.size}`);
  }
});

test("the mix has sound from start to end and lasts as long as its bars", async () => {
  const noise = (seconds) => new Float32Array(seconds * BAND_RATE).map((_, i) => Math.sin(i * 0.05) * 0.2);
  const band = new Map([["drums", noise(Object.keys(DRUMS).length * DRUM_SLOT)], ...Object.entries(BAND).map(([name, { slot, count }]) => [name, noise(Math.ceil(slot * count))])]);
  const song = compose("glad", 3);
  const { left, right } = await mixScore(song, band);
  assert.ok(Math.abs(left.length / BAND_RATE - ((song.bars * 240) / song.bpm + 4)) < 0.01);
  for (const side of [left, right]) {
    assert.ok(side.every(Number.isFinite));
    for (let bar = 0; bar < song.bars; bar += 1) {
      const from = Math.round(((bar * 240) / song.bpm) * BAND_RATE);
      assert.ok(side.subarray(from, from + BAND_RATE).some((sample) => Math.abs(sample) > 0.01), `bar ${bar}`);
    }
  }
});

test("the click tells where a recording begins", () => {
  const sound = new Float32Array(BAND_RATE);
  sound[700] = 0.9;
  sound[700 + BAND_RATE / 10] = 0.5;
  assert.equal(afterClick(sound)[0], 0.5);
});
