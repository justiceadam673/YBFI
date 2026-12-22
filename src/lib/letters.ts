/** The parts of a letter, and how plain text becomes one. Used by the letter page, its PDF and Word files, and the server. */

export interface Letter {
  date: string;
  reference: string;
  recipient: string;
  salutation: string;
  subject: string;
  /** Plain text with a few marks, read by `readBlocks`. */
  body: string;
  closing: string;
  signatory: string;
  role: string;
  copies: string;
}

export const LETTER_PARTS = ["date", "reference", "recipient", "salutation", "subject", "body", "closing", "signatory", "role", "copies"] as const satisfies readonly (keyof Letter)[];

export const EMPTY_LETTER: Letter = { date: "", reference: "", recipient: "", salutation: "", subject: "", body: "", closing: "", signatory: "", role: "", copies: "" };

/** What is printed at the foot of every letter. An empty value is left out, with its QR code. */
export interface Letterhead {
  motto: string;
  phone: string;
  email: string;
  address: string;
  website: string;
  telegram: string;
  whatsapp: string;
  signatory: string;
  role: string;
}

export const LETTERHEAD_PARTS = ["motto", "phone", "email", "address", "website", "telegram", "whatsapp", "signatory", "role"] as const satisfies readonly (keyof Letterhead)[];

export const LETTER_LEVELS = [
  { key: "correct", label: "Fix mistakes", hint: "Corrects spelling, grammar and punctuation. Your wording stays." },
  { key: "polish", label: "Polish the wording", hint: "Also makes the sentences clearer and more formal. The meaning stays." },
  { key: "layout", label: "Layout only", hint: "Keeps every word and only sets the letter in the YBFI design. No AI is used." },
] as const;

export type LetterLevel = (typeof LETTER_LEVELS)[number]["key"];

export const MAX_LETTER = 12_000;

export type Block =
  | { kind: "paragraph"; text: string }
  | { kind: "heading"; text: string }
  | { kind: "list"; items: { mark: string; text: string }[] }
  | { kind: "table"; rows: string[][] };

const LIST_ITEM = /^(?:[-•*]|(\d{1,3})[.)])\s+/;

/** Blocks are separated by an empty line. Lines starting with "- ", "1. " or "# " are lists and headings; " | " makes table columns. */
export function readBlocks(body: string): Block[] {
  const blocks: Block[] = [];
  for (const chunk of body.replace(/\r/g, "").split(/\n\s*\n/)) {
    // A list may follow its opening sentence without an empty line, so each line is looked at.
    let last: Block | undefined;
    const start = <B extends Block>(block: B) => {
      blocks.push(block);
      last = block;
      return block;
    };
    for (const line of chunk.split("\n").map((l) => l.trim()).filter(Boolean)) {
      const item = LIST_ITEM.exec(line);
      if (item) {
        const list = last?.kind === "list" ? last : start({ kind: "list", items: [] });
        list.items.push({ mark: item[1] ? `${item[1]}.` : "•", text: line.slice(item[0].length) });
      } else if (line.includes(" | ")) {
        const table = last?.kind === "table" ? last : start({ kind: "table", rows: [] });
        table.rows.push(line.split(" | ").map((cell) => cell.trim()));
      } else if (line.startsWith("# ")) start({ kind: "heading", text: line.slice(2).trim() });
      else if (last?.kind === "paragraph") last.text += `\n${line}`;
      else start({ kind: "paragraph", text: line });
    }
  }
  return blocks;
}

/** Splits "a **b** c" into its plain and bold pieces. */
export const readBold = (text: string) =>
  text.split(/\*\*(.+?)\*\*/s).map((piece, index) => ({ text: piece, bold: index % 2 === 1 })).filter((piece) => piece.text);

const withoutMarks = (text: string) => text.replace(/\*\*/g, "").replace(/^# /gm, "");

export const letterText = (letter: Letter) =>
  withoutMarks(LETTER_PARTS.map((part) => letter[part].trim()).filter(Boolean).join("\n\n"));

const MONTH = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*";
const DATE = new RegExp(`^(?:date\\s*:\\s*)?(?:[a-z]+,?\\s+)?(?:\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}\\.?,?\\s+\\d{4}|${MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?,?\\s+\\d{4}|\\d{1,2}[/.-]\\d{1,2}[/.-]\\d{2,4})\\.?$`, "i");
const REFERENCE = /^(?:our |your )?ref(?:erence)?\b\s*(?:no\.?|number)?\s*[:.]/i;
const SALUTATION = /^(?:dear\b|to whom\b|beloved\b|greetings\b|hello\b|calvary greetings\b)/i;
const CLOSING = /^(?:yours\b|your (?:brother|sister)\b|sincerely|faithfully|(?:best |kind |warm )?regards|with (?:love|regards|best)|in (?:his|christ|god)|god bless|remain blessed|respectfully|thank you\W*$|thanks\W*$)/i;
const COPIES = /^(?:cc|copy|copies|encl?|enclosures?|attachments?)\b\s*[:.]/i;
const SUBJECT = /^(?:re|subject|sub)\s*:\s*/i;
const LABEL = /(?:address|telephone|phone|tel|e-?mail|website|telegram|whatsapp)\s*[:/]\s*/gi;
const NAMES = ["young builders foundation international", "young builders foundation", "young builders", "foundation international", "ybfi"];

const bare = (text: string) => text.toLowerCase().replace(/^https?:\/\//, "").replace(/[^\p{L}\p{N}@]+/gu, " ").trim();

/** Whether a line only repeats what the letterhead already prints. */
function isLetterhead(line: string, known: string[]) {
  const text = bare(line.replace(LABEL, ""));
  return !text || NAMES.includes(text) || known.some((detail) => bare(detail) === text);
}

/** Joins a sentence that a document broke into two paragraphs. A full line that ends without punctuation is not finished. */
const mendSentences = (text: string) =>
  text.replace(/([^\n]*[\p{L}\p{N}’',])\n\s*\n(?![-•#]|\d{1,3}[.)]\s)(?=([^\n]*))/gu, (found, line: string, next: string) =>
    !line.includes(" | ") && !next.includes(" | ") && (line.length >= 50 || (line.length > 25 && /^\p{Ll}/u.test(next))) ? `${line} ` : found);

/** Finds the parts of a letter by its usual order, without changing a word. */
export function arrangeLetter(source: string, letterhead: Partial<Letterhead> = {}): Letter {
  const known = Object.values(letterhead).filter((v): v is string => Boolean(v));
  const letter = { ...EMPTY_LETTER };
  const lines = source.normalize("NFC").replace(/\r/g, "").split("\n").map((line) => line.trim());
  const plain = lines.map(withoutMarks);
  const start = plain.findIndex((line) => SALUTATION.test(line) && line.length < 120);
  let end = -1;
  for (let i = plain.length - 1; i > start; i -= 1) {
    if (CLOSING.test(plain[i]) && plain[i].split(/\s+/).length <= 7) {
      end = i;
      break;
    }
  }

  const recipient: string[] = [];
  for (const line of plain.slice(0, Math.max(start, 0))) {
    if (isLetterhead(line, known)) continue;
    if (!letter.date && DATE.test(line)) letter.date = line.replace(/^date\s*:\s*/i, "");
    else if (!letter.reference && REFERENCE.test(line)) letter.reference = line.replace(REFERENCE, "").trim();
    else recipient.push(line);
  }
  letter.recipient = recipient.join("\n");
  if (start >= 0) letter.salutation = plain[start];

  const body = lines.slice(start + 1, end < 0 ? undefined : end);
  if (start < 0) while (body.length && isLetterhead(withoutMarks(body[0]), known)) body.shift();
  while (body.length && !body[0]) body.shift();
  const first = withoutMarks(body[0] ?? "");
  const isLoud = first === first.toUpperCase() || /^\*\*[^*]+\*\*$/.test(body[0] ?? "");
  if (/\p{L}/u.test(first) && first.split(/\s+/).length <= 20 && (SUBJECT.test(first) || (isLoud && !/[.,]$/.test(first)))) {
    letter.subject = first.replace(SUBJECT, "");
    body.shift();
  }
  letter.body = mendSentences(body.join("\n").replace(/\n{3,}/g, "\n\n").trim());

  if (end >= 0) {
    letter.closing = plain[end];
    let tail = plain.slice(end + 1).filter(Boolean);
    // A row of contact labels is the foot of an older letterhead, and so is all that follows it.
    const foot = tail.findIndex((line) => (line.match(LABEL)?.length ?? 0) > 1);
    if (foot >= 0) tail = tail.slice(0, foot);
    const copies = tail.findIndex((line) => COPIES.test(line));
    if (copies >= 0) {
      letter.copies = tail.slice(copies).join("\n");
      tail = tail.slice(0, copies);
    }
    const [signatory = "", ...role] = tail.filter((line) => /[\p{L}\p{N}]/u.test(line));
    letter.signatory = signatory;
    letter.role = role.join("\n");
  }
  return letter;
}

const factsIn = (text: string) => {
  const facts = new Map<string, string>();
  const add = (key: string, shown: string) => facts.has(key) || facts.set(key, shown);
  let rest = text.normalize("NFC");
  rest = rest.replace(/(?:https?:\/\/|www\.)\S+|\S+@\S+\.\S+/gi, (found) => {
    const shown = found.replace(/[.,;:)]+$/, "");
    add(shown.toLowerCase().replace(/^https?:\/\//, ""), shown);
    return " ";
  });
  for (const [found] of rest.matchAll(/[₦$£€]?\s?\d[\d,.:/]*/g)) {
    const shown = found.trim().replace(/[.,:/]+$/, "");
    add(shown.replace(/[^\d.:/]/g, "").replace(/^0+(?=\d)/, "").replace(/\.0+$/, ""), shown);
  }
  for (const line of rest.split("\n")) {
    // A short line, such as an address or a signature, has no sentence start to skip.
    const isSentence = line.trim().split(/\s+/).length > 6;
    for (const match of line.matchAll(/\p{Lu}[\p{L}\p{M}'’-]+/gu)) {
      const before = line.slice(0, match.index).trimEnd();
      if (isSentence && (!before || /[.!?:]["”’]?$/.test(before))) continue;
      const shown = match[0].replace(/['’]s$/i, "");
      if (shown.length > 2) add(shown.toLowerCase(), shown);
    }
  }
  return facts;
};

/** Names, numbers, dates and links that are in one text and not in the other. `ignored` is text whose facts never count. */
export function changedFacts(before: string, after: string, ignored = "") {
  const had = factsIn(withoutMarks(before)), has = factsIn(withoutMarks(after)), skip = factsIn(ignored);
  const words = (text: string) => ` ${bare(text.normalize("NFC"))} `;
  const missingFrom = (facts: Map<string, string>, others: Map<string, string>, text: string) =>
    [...facts].filter(([key]) => !others.has(key) && !skip.has(key) && !(/\p{L}/u.test(key) && text.includes(` ${bare(key)} `))).map(([, shown]) => shown);
  return { missing: missingFrom(had, has, words(after)), added: missingFrom(has, had, words(before)) };
}

export interface Change {
  kind: "same" | "removed" | "added";
  text: string;
}

/** The two texts merged word by word, for showing what was changed. */
export function diffWords(before: string, after: string): Change[] {
  const split = (text: string) => withoutMarks(text).replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim().match(/\n|[^\s]+ ?/g) ?? [];
  const a = split(before), b = split(after);
  const same = (i: number, j: number) => a[i].trim() === b[j].trim();
  // table[i][j] is how many words the ends of both texts, from i and from j, share.
  const table = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) table[i][j] = same(i, j) ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
  }
  const changes: Change[] = [];
  const add = (kind: Change["kind"], text: string) => {
    const last = changes[changes.length - 1];
    if (last?.kind === kind) last.text += text;
    else changes.push({ kind, text });
  };
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && same(i, j)) {
      add("same", b[j]);
      i += 1;
      j += 1;
    } else if (j === b.length || (i < a.length && table[i + 1][j] >= table[i][j + 1])) add("removed", a[i++]);
    else add("added", b[j++]);
  }
  return changes;
}
