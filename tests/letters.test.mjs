/* Checks how a letter is read and compared. Needs no database: node --test tests/letters.test.mjs */
import assert from "node:assert/strict";
import { test } from "node:test";
import { arrangeLetter, changedFacts, diffWords, letterText, readBlocks, readBold } from "../src/lib/letters.ts";

const letterhead = { address: "Jos, Plateau State", website: "https://ybfi.vercel.app", telegram: "https://t.me/YoungBuildersFoundation" };

test("finds the parts of a letter without changing a word", () => {
  const letter = arrangeLetter(`YOUNG BUILDERS\nFOUNDATION INTERNATIONAL\n\n12th March, 2026\n\nOur Ref: YBFI/014\n\nThe Principal,\nGrace School,\nJos.\n\nDear Sir,\n\nRE: REQUEST FOR THE HALL\n\nWe ask for the hall on 4 April.\n\nWe will pay ₦50,000.\n\nYours faithfully,\n\nAda Obi\nSecretary\n\nCc: The Bursar`, letterhead);
  assert.deepEqual(letter, {
    date: "12th March, 2026", reference: "YBFI/014", recipient: "The Principal,\nGrace School,\nJos.", salutation: "Dear Sir,",
    subject: "REQUEST FOR THE HALL", body: "We ask for the hall on 4 April.\n\nWe will pay ₦50,000.",
    closing: "Yours faithfully,", signatory: "Ada Obi", role: "Secretary", copies: "Cc: The Bursar",
  });
});

test("mends broken sentences and drops the foot of an old letterhead", () => {
  const letter = arrangeLetter(`Dear Mrs. Obi\n\nIt is with genuine pleasure that we invite your child, Ada, to join\n\nus for the camp in September at the Redeemed People's\n\nAcademy, Jos.\n\nWe look forward to it.\n\nYours sincerely,\n\nBen Musa\n\nAddress:\tTelephone:\tWebsite:\n\n**Jos, Plateau State**\n\n+234000`, letterhead);
  assert.equal(letter.body, "It is with genuine pleasure that we invite your child, Ada, to join us for the camp in September at the Redeemed People's Academy, Jos.\n\nWe look forward to it.");
  assert.equal(letter.signatory, "Ben Musa");
  assert.equal(letter.role, "");
});

test("text that is not a letter all goes into the body", () => {
  const letter = arrangeLetter("We met today.\n\nAll is well.");
  assert.equal(letter.body, "We met today.\n\nAll is well.");
  assert.equal(letter.salutation, "");
});

test("reads lists, tables, headings and bold", () => {
  assert.deepEqual(readBlocks("# Costs\nPlease bring:\n- a Bible\n- a pen\n\n3. Third\n\nItem | Price\nHall | ₦5,000"), [
    { kind: "heading", text: "Costs" },
    { kind: "paragraph", text: "Please bring:" },
    { kind: "list", items: [{ mark: "•", text: "a Bible" }, { mark: "•", text: "a pen" }] },
    { kind: "list", items: [{ mark: "3.", text: "Third" }] },
    { kind: "table", rows: [["Item", "Price"], ["Hall", "₦5,000"]] },
  ]);
  assert.deepEqual(readBold("a **b** c"), [{ text: "a ", bold: false }, { text: "b", bold: true }, { text: " c", bold: false }]);
});

test("reports names, amounts and dates that changed, and nothing else", () => {
  const before = "Dear Pastor John,\n\nthe meeting hold on 4th April at Grace Hall. Bring ₦50,000 to Musa.";
  assert.deepEqual(changedFacts(before, "Dear Pastor John,\n\nThe meeting will hold on 4 April at Grace Hall. Please bring ₦50,000 to Musa."), { missing: [], added: [] });
  assert.deepEqual(changedFacts(before, "Dear Pastor James,\n\nThe meeting will hold on 5th April at Grace Hall. Please bring ₦50,000 to Musa."), { missing: ["4", "John"], added: ["5", "James"] });
});

test("shows changes word by word", () => {
  assert.deepEqual(diffWords("we was glad", "we were glad"), [
    { kind: "same", text: "we " }, { kind: "removed", text: "was " }, { kind: "added", text: "were " }, { kind: "same", text: "glad" },
  ]);
  const letter = arrangeLetter("Dear Sir,\n\nWe are **glad**.\n\nYours faithfully,\n\nAda");
  assert.ok(diffWords("Dear Sir,\n\nWe are **glad**.\n\nYours faithfully,\n\nAda", letterText(letter)).every((piece) => piece.kind === "same"));
});
