/* Checks how pasted and uploaded lists are read. Needs no database: node --test tests/contacts.test.mjs */
import assert from "node:assert/strict";
import { test } from "node:test";
import { readContacts, toPhone, toRows, vcardRows } from "../src/lib/contacts.ts";

const read = (text, channel = "whatsapp") => readContacts(toRows(text), channel);
const pairs = (text, channel) => read(text, channel).contacts.map((contact) => [contact.name, contact.to]);

test("Nigerian numbers in every usual form become the same number", () => {
  for (const number of ["08031234567", "0803 123 4567", "0803-123-4567", "+2348031234567", "+234 803 123 4567", "2348031234567", "002348031234567", "+234 (0) 803 123 4567", "8031234567"]) {
    assert.deepEqual(pairs(number), [[null, "2348031234567"]], number);
  }
  assert.equal(toPhone("+44 7911 123456"), "447911123456");
  for (const bad of ["0803123456", "080312345678", "12345", "", "+234 1 234", "0123456789"]) assert.equal(toPhone(bad), null, bad);
});

test("several numbers on one line are kept apart", () => {
  assert.deepEqual(pairs("08031234567, 08051234567 0703 123 4567").map(([, to]) => to), ["2348031234567", "2348051234567", "2347031234567"]);
  assert.deepEqual(pairs("08031234567\n+234 803 123 4567\n447911123456").map(([, to]) => to), ["2348031234567", "447911123456"]);
});

test("names are found beside the address", () => {
  assert.deepEqual(pairs("Ada Obi, 08031234567\n1. Ben Musa - 08051234567\n07031234567 Chi"), [["Ada Obi", "2348031234567"], ["Ben Musa", "2348051234567"], ["Chi", "2347031234567"]]);
  assert.deepEqual(pairs("Ada Obi <Ada@Example.com>; ben@example.com", "email").map(([, to]) => to), ["ada@example.com", "ben@example.com"]);
  assert.deepEqual(pairs("Ada Obi <Ada@Example.com>", "email"), [["Ada Obi", "ada@example.com"]]);
});

test("headings decide which column is which", () => {
  const sheet = 'Reg No,First Name,Last Name,Phone Number,Email\n20260001234,Ada,"Obi, Jr",08031234567,ada@example.com\n20260001235,Ben,Musa,,ben@example.com';
  assert.deepEqual(pairs(sheet), [["Ada Obi Jr", "2348031234567"]]);
  assert.equal(read(sheet).unread.length, 1);
  assert.deepEqual(pairs(sheet, "email"), [["Ada Obi Jr", "ada@example.com"], ["Ben Musa", "ben@example.com"]]);
});

test("lines without an address are reported, and made-up walk-in emails are refused", () => {
  assert.deepEqual(read("Ada 0803123\n08051234567").unread, ["Ada 0803123"]);
  assert.deepEqual(pairs("x1@walkin.ybfi, real@example.com", "email"), [[null, "real@example.com"]]);
  assert.deepEqual(read("").contacts, []);
});

test("contacts saved from a phone", () => {
  const card = "BEGIN:VCARD\r\nVERSION:2.1\r\nN:Obi;Ada\r\nFN:Ada Obi\r\nTEL;CELL:0803 123 4567\r\nitem1.TEL;type=WORK:+447911123456\r\nEND:VCARD\r\nBEGIN:VCARD\r\nFN:No Number\r\nEND:VCARD\r\n";
  assert.deepEqual(readContacts(vcardRows(card), "whatsapp").contacts, [{ name: "Ada Obi", to: "2348031234567" }, { name: "Ada Obi", to: "447911123456" }]);
});
