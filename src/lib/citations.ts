import { clock, type TeachingSource } from "./teachings.ts";

export type CitableSource = Omit<TeachingSource, "n" | "moments"> & {
  at?: number;
  /** What the teaching says here, for checking the answer against it. */
  says: string;
};

// The AI writes [[M3.2]] for point 2 of message M3, or [[A4]] for a whole article. It sometimes puts several in one pair.
const MARK = /\s*\[\[?\s*([MTAV]\d+(?:\.\d+)?(?:\s*[,;]\s*[MTAV]\d+(?:\.\d+)?)*)\s*\]\]?/g;
const SINGLE = /(?<!\[)\[\s*([MTAV]\d[^\[\]]*)\](?!\])/g;
// Commas between marks and brackets around them would be left hanging when a mark is taken out.
const BETWEEN = /(\]\])\s*[,;]\s*(?=\[\[)/g;
const AROUND = /\(\s*((?:\[\[[^\]]*\]\]\s*)+)\)/g;
const HANGING = /\s*[,;]\s*(?=(?:\[\[[^\]]*\]\]\s*)+(?:\)|$))/gm;
const SCRIPTURE_LINE = /^\W*(?:supporting |key |the )?scriptures?\b/i;
const LINK = /\[([^\]]+)\]\((?:https?:\/\/|\/)[^)]*\)/g;

const cite = (mark: string, citable: Map<string, CitableSource>) => citable.get(mark) ?? citable.get(mark.split(".")[0]);

/** Each thought in the answer that carries a mark, next to what the teaching says there, in order. */
export function markedThoughts(answer: string, citable: Map<string, CitableSource>) {
  const thoughts: { thought: string; says: string }[] = [];
  let end = 0;
  let thought = "";
  for (const match of answer.matchAll(MARK)) {
    const before = answer.slice(end, match.index).split("\n").pop()!.trim();
    // Two marks in a row belong to the same thought.
    if (/[\p{L}\p{N}]/u.test(before)) {
      // In confessions a mark often stands after the Bible references, below the confession it belongs to.
      const above = SCRIPTURE_LINE.test(before) && answer.slice(0, match.index).replace(MARK, "").trimEnd().split("\n").slice(0, -1).findLast((line) => line.trim());
      thought = above ? `${above.trim()} ${before}` : before;
    }
    end = match.index + match[0].length;
    for (const mark of match[1].split(/\s*[,;]\s*/)) {
      const cited = cite(mark, citable);
      if (cited) thoughts.push({ thought, says: cited.says });
    }
  }
  return thoughts;
}

/**
 * Turns the AI's marks into numbered sources, one for each teaching. Only teachings that were really given
 * to the AI can become a source: unknown marks, and any address the AI wrote itself, are taken out. `supported`
 * says for each of the marked thoughts whether its teaching bears it out; the marks of the others are taken out too.
 */
export function resolveCitations(answer: string, citable: Map<string, CitableSource>, supported?: boolean[]) {
  let nth = 0;
  let last = "";
  let lastEnd = 0;
  const sources: TeachingSource[] = [];
  const text = answer
    .replace(LINK, "$1")
    // Numbers in square brackets are kept for sources.
    .replace(/\[(\d{1,3})\]/g, "($1)")
    .replace(SINGLE, "[[$1]]")
    .replace(BETWEEN, "$1")
    .replace(HANGING, " ")
    .replace(AROUND, "$1")
    .replace(MARK, (_, marks: string, offset: number, whole: string) => {
      const found = new Map<number, string>();
      for (const mark of marks.split(/\s*[,;]\s*/)) {
        const cited = cite(mark, citable);
        if (!cited || supported?.[nth++] === false) continue;
        const { at, says: _says, ...teaching } = cited;
        let source = sources.find((s) => s.url === teaching.url);
        if (!source) sources.push((source = { n: sources.length + 1, ...teaching, moments: [] }));
        if (at !== undefined && !source.moments.includes(at)) source.moments.push(at);
        // One thought needs one moment of each teaching.
        if (!found.has(source.n)) found.set(source.n, at === undefined ? `[${source.n}]` : `[${source.n} at ${clock(at)}]`);
      }
      const label = [...found.values()].join("");
      // The same moment twice in a row on one line says nothing new.
      const repeated = label === last && !whole.slice(lastEnd, offset).includes("\n");
      if (!label || repeated) return "";
      last = label;
      lastEnd = offset;
      return /[\s*_(]$/.test(whole.slice(0, offset)) || !offset ? label : ` ${label}`;
    })
    .trim();
  for (const source of sources) source.moments.sort((a, b) => a - b);
  return { text: dropUnsourced(text, citable, sources), sources };
}

const SENTENCE_END = /(?<=[.!?]["”’*_)]*)\s+(?=[\p{Lu}"“*_(])/u;
const NUMBERED = /\[\d+(?: at [\d:]+)?\]/;
const NAMED = /(?:["“”'‘*_]|\b(?:[Ii]n|[Mm]essage|[Tt]eaching|[Rr]ecording|[Aa]rticle) )$/;

/** The ways the AI shortens a title, such as "Faith Seminar" for "Day 2 - Faith Seminar: The Just Shall Live By Faith". */
function titleForms(title: string) {
  const whole = title.replace(/ by (?:Pastor|Bro|Brother|Sir) .*$/, "").trim();
  const undated = whole.replace(/^Day \d+ - /, "");
  const parts = [whole, undated].flatMap((form) => form.split(/\s*(?::|\.{3})\s*/));
  // One word alone, such as "Prayers", is too common to count as a title.
  return [title, whole, undated, ...parts].filter((form) => form === title || form.includes(" "));
}

/**
 * Takes out sentences that name a teaching which did not end up as a source. The answer would otherwise
 * still say "In this message, the pastor teaches that..." after the check found that the message does not say it.
 */
function dropUnsourced(text: string, citable: Map<string, CitableSource>, sources: TeachingSource[]) {
  const sourced = new Set(sources.flatMap((s) => titleForms(s.title)));
  const titles = [...new Set([...citable.values()].flatMap((c) => titleForms(c.title)))].filter((title) => !sourced.has(title));
  // With a source beside it, the thought was checked.
  const names = (sentence: string) =>
    !NUMBERED.test(sentence) &&
    titles.some((title) => {
      const at = sentence.indexOf(title);
      return at >= 0 && NAMED.test(sentence.slice(0, at));
    });
  const kept = text
    .split("\n")
    .map((line) => {
      if (line.startsWith("#")) return line;
      const [, start, rest] = line.match(/^(\s*(?:>\s*)?(?:(?:[-*+]|\d+[.)])\s+)?(?:\*\*[^*]+:\*\*\s*)?)(.*)$/)!;
      const sentences = rest.split(SENTENCE_END);
      const allowed = sentences.filter((sentence) => !names(sentence));
      if (allowed.length === sentences.length) return line;
      const left = allowed.join(" ").trim();
      return left ? start + left : null;
    })
    .filter((line) => line !== null)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return kept || text;
}
