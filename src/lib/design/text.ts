import { cssFamily, nearestWeight } from "./fonts";
import type { TextElement } from "./types";

/** Measures a line at 100 pixels. Widths grow evenly with the size, so one measurement is enough. */
export interface Ruler {
  width(text: string, font: string, weight: number): number;
  /** Height of a capital letter. */
  capital(font: string, weight: number): number;
}

export const fontString = (font: string, weight: number, size: number) => `${nearestWeight(font, weight)} ${size}px ${cssFamily(font)}`;

export function canvasRuler(): Ruler {
  const ctx = document.createElement("canvas").getContext("2d")!;
  const known = new Map<string, number>();
  const measure = (text: string, font: string, weight: number, read: (box: TextMetrics) => number, key: string) => {
    const name = `${key}|${font}|${weight}|${text}`;
    const old = known.get(name);
    if (old !== undefined) return old;
    ctx.font = fontString(font, weight, 100);
    const value = read(ctx.measureText(text));
    if (known.size > 20_000) known.clear();
    known.set(name, value);
    return value;
  };
  return {
    width: (text, font, weight) => measure(text, font, weight, (box) => box.width, "w"),
    capital: (font, weight) => measure("H", font, weight, (box) => box.actualBoundingBoxAscent || 70, "h"),
  };
}

const segmenter = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
/** Letters as people see them, so ẹ́ stays together. */
export const letters = (text: string) => (segmenter ? Array.from(segmenter.segment(text), (part) => part.segment) : Array.from(text));

export type TextStyle = Pick<TextElement, "text" | "font" | "weight" | "spacing" | "leading" | "caps">;

const lineWidth = (line: string, style: TextStyle, ruler: Ruler) =>
  ruler.width(line, style.font, style.weight) / 100 + (style.spacing ? style.spacing * Math.max(0, letters(line).length - 1) : 0);

/** Breaks the words into lines no wider than `room`, which is in multiples of the letter size. */
function breakLines(paragraphs: string[], room: number, style: TextStyle, ruler: Ruler) {
  const lines: string[] = [];
  for (const paragraph of paragraphs) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const longer = line ? `${line} ${word}` : word;
      if (line && lineWidth(longer, style, ruler) > room) {
        lines.push(line);
        line = word;
      } else line = longer;
    }
    lines.push(line);
  }
  return lines;
}

export interface TextLayout {
  size: number;
  lines: { text: string; width: number }[];
  width: number;
  height: number;
}

/** Finds the lines, and with `fit` the largest size up to `size` at which they stay inside the box. */
export function layoutText(style: TextStyle & { size: number; fit?: boolean }, w: number, h: number, ruler: Ruler): TextLayout {
  const text = style.caps ? style.text.toLocaleUpperCase() : style.text;
  const paragraphs = text.split("\n");
  const widest = Math.max(0.01, ...text.split(/\s+/).map((word) => lineWidth(word, style, ruler)));
  let size = style.size;
  if (style.fit) {
    const fits = (candidate: number) => widest * candidate <= w && breakLines(paragraphs, w / candidate, style, ruler).length * candidate * style.leading <= h;
    if (!fits(size)) {
      let [low, high] = [1, size];
      for (let step = 0; step < 18; step += 1) {
        const middle = (low + high) / 2;
        if (fits(middle)) low = middle;
        else high = middle;
      }
      size = low;
    }
  }
  const room = Math.max(w / size, widest);
  let lines = breakLines(paragraphs, room + 0.001, style, ruler);
  // Evens out the lines, so no word is left alone on the last one.
  if (lines.length > paragraphs.length) {
    let [low, high] = [widest, room];
    for (let step = 0; step < 9; step += 1) {
      const middle = (low + high) / 2;
      if (breakLines(paragraphs, middle, style, ruler).length <= lines.length) high = middle;
      else low = middle;
    }
    lines = breakLines(paragraphs, high + 0.001, style, ruler);
  }
  const measured = lines.map((line) => ({ text: line, width: lineWidth(line, style, ruler) * size }));
  return { size, lines: measured, width: Math.max(0, ...measured.map((line) => line.width)), height: lines.length * size * style.leading };
}
