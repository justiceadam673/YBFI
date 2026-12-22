/** A paragraph of a recording, with the second where it begins. */
export type Paragraph = { at: number; text: string };

const PARAGRAPH_SECONDS = 45;
const LONGEST_SECONDS = 90;
/** Nobody speaks faster than this for minutes on end. More text means that the AI made something up. */
const CHARS_A_SECOND = 28;

type Word = { word?: string; startOffset?: string };

/** Joins the words of Google's transcription model into paragraphs that end with a sentence. */
export function fromWords(words: Word[], start: number): Paragraph[] {
  const pieces = words.filter((w) => w.word).map((w) => ({ at: start + parseFloat(w.startOffset ?? "0"), text: w.word! }));
  return paragraphs(pieces);
}

/**
 * Reads lines such as "[01:20] text" written by a general model. Gives null when they can't be a true
 * transcript: times that go back or run past the end, or more text than fits in the time.
 */
export function fromLines(answer: string, start: number, seconds: number): Paragraph[] | null {
  const pieces: Paragraph[] = [];
  let latest = 0;
  for (const line of answer.split("\n")) {
    const match = line.match(/^\s*\[(\d{1,2}):(\d{2})\]\s*(.*)$/);
    if (!match) {
      if (line.trim() && pieces.length) pieces[pieces.length - 1].text += ` ${line.trim()}`;
      continue;
    }
    const at = Number(match[1]) * 60 + Number(match[2]);
    if (at < latest - 5 || at > seconds + 5) return null;
    latest = Math.max(latest, at);
    pieces.push({ at: start + latest, text: match[3].trim() });
  }
  const chars = pieces.reduce((sum, piece) => sum + piece.text.length, 0);
  if (chars > seconds * CHARS_A_SECOND) return null;
  return paragraphs(pieces.filter((piece) => piece.text && !/^[([](music|singing|silence|applause)[^)\]]*[)\]]$/i.test(piece.text)));
}

function paragraphs(pieces: Paragraph[]): Paragraph[] {
  const found: Paragraph[] = [];
  let open: Paragraph | null = null;
  for (const piece of pieces) {
    const long = open ? piece.at - open.at : 0;
    if (!open || long >= LONGEST_SECONDS || (long >= PARAGRAPH_SECONDS && /[.!?]["”’]?$/.test(open.text))) found.push((open = { at: Math.floor(piece.at), text: piece.text }));
    else open.text += ` ${piece.text}`;
  }
  return found.map(({ at, text }) => ({ at, text: text.replace(SOUND_MARKS, " ").replace(/\s+/g, " ").trim() })).filter(({ text }) => !isNoise(text));
}

/** Such as <music>, [music] or [02:10], which the models put between the words. */
const SOUND_MARKS = /<\/?[a-z][a-z ]*>|[([](?:music|singing|speaking|applause|silence|\d{1,2}:\d{2})[)\]]/gi;

/** In a song the same three words come back again and again. In speech, even with much repetition, they hardly do. */
export function isSong(text: string) {
  const words = text.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? [];
  const threes = words.slice(2).map((_, i) => words.slice(i, i + 3).join(" "));
  return threes.length >= 15 && new Set(threes).size < threes.length * 0.7;
}

/** Over music, a model often writes the same few words again and again. */
function isNoise(text: string) {
  const words = text.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? [];
  return !words.length || (words.length >= 6 && new Set(words).size <= words.length / 4);
}
