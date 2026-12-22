/* Checks how GospelBuddy's marks become links to teachings. Needs no database: node --test tests/citations.test.mjs */
import assert from "node:assert/strict";
import { test } from "node:test";
import { markedThoughts, resolveCitations } from "../src/lib/citations.ts";
import { momentUrl, readMark, withSources } from "../src/lib/teachings.ts";

const message = { kind: "message", title: "Made Righteous", speaker: "Pastor Paul", url: "/messages?play=a", says: "Summary" };
const citable = new Map([
  ["M1", message],
  ["M1.1", { ...message, at: 60, says: "First" }],
  ["M1.2", { ...message, at: 3725, says: "Second" }],
  ["A2", { kind: "article", title: "Choose life", speaker: null, url: "/blog?post=b", says: "Article" }],
]);

test("each teaching gets one number, with the moments used in order", () => {
  const { text, sources } = resolveCitations("One [[A2]]. Two [[M1.2]], three [[A2]], four [[M1.1]].", citable);
  assert.equal(text, "One [1]. Two [2 at 1:02:05], three [1], four [2 at 1:00].");
  assert.deepEqual(sources.map((s) => [s.n, s.url, s.moments]), [[1, "/blog?post=b", []], [2, "/messages?play=a", [60, 3725]]]);
});

test("a mark in the answer leads to its moment", () => {
  const { sources } = resolveCitations("[[M1.2]]", citable);
  const { source, at } = readMark("[1 at 1:02:05]", sources);
  assert.equal(momentUrl(source, at), "/messages?play=a&at=3725");
  assert.equal(readMark("[7]", sources), undefined);
  assert.equal(readMark("plain", sources), undefined);
});

test("a teaching that was not given to the AI never becomes a source", () => {
  assert.deepEqual(resolveCitations("Invented [[M9.1]] and [[T5]].", citable), { text: "Invented and.", sources: [] });
});

test("an unknown point falls back to its message, and shared or single brackets still work", () => {
  const { text } = resolveCitations("A [[M1.7]] b [[M1.1, M1.2, A2]] c [A2]", citable);
  assert.equal(text, "A [1] b [1 at 1:00][2] c [2]");
});

test("addresses and numbers the AI writes itself can't pass as sources", () => {
  const { text } = resolveCitations("See [this](https://evil.example/x) and [1] too.", citable);
  assert.equal(text, "See this and (1) too.");
});

test("a thought its teaching does not bear out loses its mark", () => {
  const answer = "- One [[M1.1]] and two [[M1.2]][[A2]]\n- Three [[M9]] [[A2]]";
  assert.deepEqual(markedThoughts(answer, citable), [
    { thought: "- One", says: "First" },
    { thought: "and two", says: "Second" },
    { thought: "and two", says: "Article" },
    { thought: "- Three", says: "Article" },
  ]);
  const { text, sources } = resolveCitations(answer, citable, [false, true, false, true]);
  assert.equal(text, "- One and two [1 at 1:02:05]\n- Three [2]");
  assert.deepEqual(sources.map((s) => s.title), ["Made Righteous", "Choose life"]);
});

test("taken out and repeated marks leave no stray signs", () => {
  const answer = "One [[M1.1]], [[M1.2]]. Two ([[M1.2]]). **[[A2]] Choose life**";
  assert.equal(resolveCitations(answer, citable, [false, true, true, true]).text, "One [1 at 1:02:05]. Two. **[2] Choose life**");
});

test("copied answers carry full addresses", () => {
  const { text, sources } = resolveCitations("Righteous [[M1.1]]", citable);
  assert.equal(
    withSources(text, sources, "https://ybfi.example"),
    "Righteous [1 at 1:00]\n\nFrom YBFI teachings:\n[1] Made Righteous, Pastor Paul: https://ybfi.example/messages?play=a&at=60",
  );
});

test("a sentence that names a teaching goes when the teaching is not a source", () => {
  const answer = [
    "2. **Pray boldly:** God hears you. In *Made Righteous*, Pastor Paul teaches that drugs are bad [[M1.1]]. Cast your cares on Him.",
    '- Listen to "Made Righteous".',
    "You are made righteous in Christ.",
  ].join("\n");
  assert.equal(resolveCitations(answer, citable, [false]).text, "2. **Pray boldly:** God hears you. Cast your cares on Him.\nYou are made righteous in Christ.");
  assert.match(resolveCitations(answer, citable, [true]).text, /In \*Made Righteous\*.*\[1 at 1:00\][^]*Listen to "Made Righteous"/);
});

test("a shortened title counts as naming the teaching", () => {
  const seminar = new Map([["M1", { ...message, title: "Day 2 - Faith Seminar: The Just Shall Live By Faith" }], ["M2", { ...message, title: "Made Righteous by Pastor Paul" }]]);
  const answer = 'God is near. In the message *"Day 2 - Faith Seminar"*, he says so. As taught in *"Made Righteous"*, you are loved. Rest.';
  assert.equal(resolveCitations(answer, seminar).text, "God is near. Rest.");
});

test("a mark on a scripture line belongs to the confession above it, and leaves no loose sign behind", () => {
  const answer = "- **Confession:** I am free from guilt.\n- **Supporting Scripture:** Romans 5:1; [[M1.1]]\n(Proverbs 13:20; [[M1.2]])";
  assert.match(markedThoughts(answer, citable)[0].thought, /free from guilt.*Romans 5:1/);
  assert.equal(resolveCitations(answer, citable, [false, false]).text, "- **Confession:** I am free from guilt.\n- **Supporting Scripture:** Romans 5:1\n(Proverbs 13:20)");
});

test("marks in single brackets leave no commas behind, and a sentence with a source stays", () => {
  assert.equal(resolveCitations("No guilt [M1.1], [M1.2], [A2].", citable, [false, false, false]).text, "No guilt.");
  const { text, sources } = resolveCitations('Listen to "Made Righteous" and read this [[A2]]. In "Made Righteous" he says more.', citable);
  assert.equal(text, 'Listen to "Made Righteous" and read this [1].');
  assert.equal(sources.length, 1);
});
