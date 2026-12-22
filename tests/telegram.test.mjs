/* Checks how the channel page is read. Needs no database: node --test tests/telegram.test.mjs */
import assert from "node:assert/strict";
import { test } from "node:test";
import { isNewRecording, oldestPost, readRecordings } from "../src/lib/telegram.ts";

const file = (post, icon, title, extra) => `<a class="tgme_widget_message_document_wrap" href="https://t.me/YoungBuildersFoundation/${post}?single">
  <div class="tgme_widget_message_document_icon accent_bg ${icon}"></div><div class="tgme_widget_message_document">
  <div class="tgme_widget_message_document_title accent_color" dir="auto">${title}</div>
  <div class="tgme_widget_message_document_extra" dir="auto">${extra}</div></div></a>`;
const post = (id, date, body) => `<div class="tgme_widget_message_wrap js-widget_message_wrap"><div data-post="YoungBuildersFoundation/${id}">${body}
  <time datetime="${date}" class="time">20:00</time></div></div>`;

test("reads recordings newest first and skips everything else", () => {
  const page = post(9, "2026-09-10T20:00:00+00:00", "Live stream started")
    + post(10, "2026-09-11T20:00:00+00:00", file(10, "audio", "PRAYERS &amp; FAITH", "Moyo Akin-Ojo"))
    + post(11, "2026-09-12T19:57:00+00:00", file(11, "", "Following_God&#39;s_Plan.aac", "69.1 MB") + file(12, "", "Record20250301172705.aac", "17.1 MB") + file(13, "", "notes.pdf", "1 MB"));
  const found = readRecordings(page);
  assert.deepEqual(found.map((r) => [r.post, r.title, r.speaker]), [[12, "New recording", null], [11, "Following God's Plan", null], [10, "PRAYERS & FAITH", "Moyo Akin-Ojo"]]);
  assert.equal(found[0].url, "https://t.me/YoungBuildersFoundation/12");
  assert.equal(oldestPost(page), 9);
});

test("a page without recordings gives none", () => {
  assert.deepEqual(readRecordings("<html>Something else</html>"), []);
  assert.equal(oldestPost("<html></html>"), null);
});

test("a recording is new for two weeks", () => {
  const recording = { posted_at: "2026-09-12T00:00:00.000Z" };
  assert.equal(isNewRecording(recording, Date.parse("2026-09-20")), true);
  assert.equal(isNewRecording(recording, Date.parse("2026-09-27")), false);
});
