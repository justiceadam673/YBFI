/* Checks which song links are taken and how. Needs no database: node --test tests/songLink.test.mjs */
import assert from "node:assert/strict";
import { test } from "node:test";
import { looksLikeSound, songFileAddress } from "../src/lib/songLink.ts";

const bytes = (...parts) => Uint8Array.from(parts.flatMap((part) => (typeof part === "string" ? [...part].map((c) => c.charCodeAt(0)) : [part])));

test("Drive and Dropbox links lead to the file itself", () => {
  const id = "1AbCdEfGhIjKlMnOp";
  for (const link of [`https://drive.google.com/file/d/${id}/view?usp=sharing`, `drive.google.com/open?id=${id}`, `https://drive.google.com/uc?id=${id}`]) {
    assert.equal(new URL(songFileAddress(link).address).searchParams.get("id"), id);
  }
  assert.ok(songFileAddress(`https://drive.google.com/drive/folders/${id}`).problem);
  assert.equal(songFileAddress("https://www.dropbox.com/s/abc/song.mp3?dl=0").address, "https://www.dropbox.com/s/abc/song.mp3?dl=1");
  assert.equal(songFileAddress("http://music.example.org/a.mp3").address, "https://music.example.org/a.mp3");
});

test("links that can't give a song are refused with a reason", () => {
  for (const link of ["https://www.youtube.com/watch?v=x", "https://open.spotify.com/track/x", "https://m.boomplay.com/songs/1", "ftp://a.org/x.mp3", "https://localhost/x.mp3", "https://a.org:8080/x.mp3", "https://me:pass@a.org/x", "not a link"]) {
    assert.ok(songFileAddress(link).problem, link);
  }
  assert.ok(songFileAddress("https://notyoutube.com/a.mp3").address);
});

test("sound is known by how it begins", () => {
  for (const start of [bytes("ID3", 4), bytes("OggS"), bytes("RIFF", 1, 1, 1, 1, "WAVE"), bytes(0, 0, 0, 32, "ftypM4A "), bytes(0xff, 0xfb, 0x90, 0)]) assert.ok(looksLikeSound(start));
  for (const start of [bytes("<!DOCTYPE html>"), bytes("RIFF", 1, 1, 1, 1, "WEBP"), bytes("%PDF-1.7"), bytes(0xff, 0xd8, 0xff), bytes()]) assert.ok(!looksLikeSound(start));
});
