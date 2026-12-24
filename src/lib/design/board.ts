import { MINISTRY_LOGO } from "@/lib/ministry";
import { between, seededRandom, type Random } from "@/lib/tagArt";
import { PALETTES, SCHEMES, contrast, fade, isDark, mix, readable, schemeOf, type Scheme } from "./colours";
import { FONT_PAIRS, type FontPair } from "./fonts";
import { PATTERNS, type PatternKey } from "./patterns";
import { SHAPES } from "./shapes";
import { layoutText, type Ruler } from "./text";
import { NORMAL_LOOK, formatOf, solid, type DesignElement, type MetalKey, type Paint, type PhotoElement, type Recipe, type ShapeElement, type TextElement, type WordKey, type Words } from "./types";

export interface Box { x: number; y: number; w: number; h: number }
export const coloursOf = (recipe: Recipe): readonly string[] => recipe.colors ?? PALETTES[recipe.palette % PALETTES.length].colors;
export const inset = ({ x, y, w, h }: Box, by: number, byY = by): Box => ({ x: x + by, y: y + byY, w: w - by * 2, h: h - byY * 2 });

type Voice = "display" | "body" | "script" | "label";
export interface Line {
  word?: WordKey;
  voice?: Voice;
  /** The largest size, as a share of the page's unit. */
  size?: number;
  paint?: Paint | string;
  label?: { color: string; round: number };
  /** Space below, as a share of the unit. */
  gap?: number;
  extra?: Partial<TextElement>;
  /** Instead of words: a shape this wide and high. */
  shape?: string;
  w?: number;
  h?: number;
  /** The date and the place, side by side when there is room. */
  facts?: boolean;
}
interface StackOptions {
  align?: "left" | "center" | "right";
  valign?: "top" | "middle" | "bottom";
  /** What the words lie on, so that they can be read. The page's own colour unless given. */
  on?: string;
  ink?: string;
  accent?: string;
}

/** The page a layout works on: its size, colours, fonts and words, and the few ways of putting things on it. */
export class Board {
  readonly W: number;
  readonly H: number;
  /** The measure that everything else follows. */
  readonly u: number;
  readonly margin: number;
  readonly wide: boolean;
  readonly tall: boolean;
  readonly random: Random;
  readonly colors: Scheme;
  readonly fonts: FontPair;
  readonly pattern: PatternKey;
  readonly page: Box;
  background: Paint;
  readonly elements: DesignElement[] = [];

  constructor(readonly recipe: Recipe, format: string, readonly words: Words, readonly photos: string[], readonly showLogo: boolean, private readonly ruler: Ruler) {
    const { width, height } = formatOf(format);
    this.W = width;
    this.H = height;
    this.wide = width > height * 1.15;
    this.tall = height > width * 1.6;
    this.u = Math.min(width, height * (this.wide ? 1.12 : 1));
    this.margin = this.u * 0.07;
    this.random = seededRandom(`design${recipe.layout}-${recipe.variant}`);
    this.colors = schemeOf(coloursOf(recipe), recipe.scheme);
    this.fonts = FONT_PAIRS[recipe.fonts % FONT_PAIRS.length];
    this.pattern = PATTERNS[recipe.pattern % PATTERNS.length];
    this.page = { x: 0, y: 0, w: width, h: height };
    this.background = solid(this.colors.bg);
  }

  /** Colours for words on something: plain ones, and ones that stand out. */
  inkOn(ground: string) {
    const [dark, main, accent, second, light] = this.colors.all;
    const ink = ground === this.colors.bg ? this.colors.ink : readable(ground, isDark(ground) ? [light, "#ffffff"] : [dark, light]);
    return { ink, accent: readable(ground, [accent, main, second, light, dark, ink].filter((color) => color !== ground), 3.6) };
  }

  chance = (share: number) => this.random() < share;
  choose = <T,>(...items: T[]) => items[Math.floor(this.random() * items.length)];
  between = (low: number, high: number) => between(this.random, low, high);
  get formal() {
    return this.fonts.moods.includes("elegant");
  }
  /** Festive and elegant designs may shine. */
  get metal(): MetalKey | null {
    const { moods } = PALETTES[this.recipe.palette % PALETTES.length];
    return this.formal && moods.includes("elegant") && this.recipe.variant % 3 === 0 && this.colors.bg === this.colors.dark ? "gold" : null;
  }
  shine(color: string): Paint {
    return this.metal ? { type: "foil", metal: this.metal } : solid(color === this.colors.accent ? this.inkOn(this.colors.bg).accent : color);
  }

  /** A pattern that stays in the background. */
  quiet(base = this.colors.bg, strength = 0.14, size = 1): Paint {
    const { accent, second, ink } = this.colors;
    return { type: "pattern", pattern: this.pattern, base, colors: [mix(base, ink, strength * 0.7), mix(base, accent, strength * 1.2), mix(base, second, strength)], size: this.u * this.between(0.07, 0.15) * size, angle: this.choose(0, 0, 0, 45, -20), seed: this.recipe.variant };
  }
  /** A pattern to be looked at. */
  loud(base = this.colors.bg, size = 1): Paint {
    const colors = [this.colors.accent, this.colors.second, ...this.colors.all].filter((color, index, all) => color !== base && all.indexOf(color) === index && contrast(color, base) > 1.25);
    return { type: "pattern", pattern: this.pattern, base, colors: colors.slice(0, 4), size: this.u * this.between(0.08, 0.17) * size, angle: this.choose(0, 0, 0, 45), seed: this.recipe.variant };
  }

  private place<Kind extends DesignElement>(part: string, box: Box, rest: Omit<Kind, "id" | "part" | "x" | "y" | "w" | "h" | "angle" | "opacity"> & Partial<Pick<Kind, "angle" | "opacity">>) {
    const element = { id: `part-${part}`, part, angle: 0, opacity: 1, ...rest, x: box.x + box.w / 2, y: box.y + box.h / 2, w: box.w, h: box.h } as unknown as Kind;
    this.elements.push(element);
    return element;
  }
  shape(part: string, shape: string, box: Box, fill: Paint | string | null, rest: Partial<ShapeElement> = {}) {
    return this.place<ShapeElement>(part, box, { kind: "shape", shape, stroke: null, ...rest, fill: typeof fill === "string" ? solid(fill) : fill });
  }
  /** A shape in its own proportions, around a middle point. */
  mark(part: string, shape: string, x: number, y: number, h: number, fill: Paint | string, rest: Partial<ShapeElement> = {}) {
    const w = h * (SHAPES[shape].ratio ?? 1);
    return this.shape(part, shape, { x: x - w / 2, y: y - h / 2, w, h }, fill, rest);
  }
  photo(slot: number, shape: string, box: Box, rest: Partial<PhotoElement> = {}) {
    return this.place<PhotoElement>(`photo-${slot}`, box, { kind: "photo", asset: this.photos[slot] ?? null, shape, zoom: 1, focusX: 0.5, focusY: 0.16, ...NORMAL_LOOK, empty: this.loud(this.colors.accent), duo: [this.colors.dark, this.colors.light], ...rest });
  }
  logo(x: number, y: number, size = this.u * 0.11) {
    if (!this.showLogo) return;
    this.place<PhotoElement>("logo", { x, y, w: size, h: size }, { kind: "photo", asset: MINISTRY_LOGO, shape: "circle", zoom: 1.26, focusX: 0.5, focusY: 0.42, ...NORMAL_LOOK });
  }

  private voice(voice: Voice): Pick<TextElement, "font" | "weight" | "caps" | "spacing" | "leading"> {
    const { display, body, script } = this.fonts;
    if (voice === "display") return { font: display.font, weight: display.weight, caps: display.caps, spacing: display.spacing ?? 0, leading: display.leading ?? 1.05 };
    if (voice === "script") return { font: script.font, weight: script.weight, caps: false, spacing: 0, leading: 1.15 };
    if (voice === "label") return { font: body.font, weight: 700, caps: true, spacing: 0.12, leading: 1.3 };
    return { font: body.font, weight: body.weight, caps: false, spacing: 0, leading: 1.36 };
  }
  text(part: string, word: WordKey, box: Box, size: number, options: { voice?: Voice; align?: "left" | "center" | "right"; valign?: "top" | "middle" | "bottom"; paint?: Paint | string; label?: { color: string; round: number } } & Omit<Partial<TextElement>, "paint"> = {}) {
    const text = options.text ?? this.words[word];
    if (!text.trim()) return null;
    const { voice = "body", align = "left", valign = "middle", paint = this.colors.ink, ...rest } = options;
    return this.place<TextElement>(part, box, { kind: "text", text, word, size, fit: true, align, valign, ...this.voice(voice), ...rest, paint: typeof paint === "string" ? solid(paint) : paint });
  }

  /** Sets the lines under each other. The headline gets all the room that the others leave. */
  stack(box: Box, lines: Line[], { align = "center", valign = "middle", on = this.colors.bg, ...own }: StackOptions = {}) {
    const { u, words } = this;
    const { ink, accent } = { ...this.inkOn(on), ...own };
    const live = lines.filter((line) => (line.word ? words[line.word].trim() : line.facts ? words.when.trim() || words.where.trim() : true));
    // A divider belongs between two things, not at an end.
    while (live.length && live.at(-1)!.shape) live.pop();
    const measure = (line: Line, size: number, h = Infinity, w = box.w, word = line.word!) =>
      layoutText({ ...this.voice(line.voice ?? "body"), ...line.extra, text: words[word], size, fit: true }, w, h, this.ruler);
    const factSize = (line: Line) => (line.size ?? 0.036) * u;
    const facts = (line: Line, k: number) => {
      const [when, where] = (["when", "where"] as const).map((word) => (words[word].trim() ? word : null));
      const size = factSize(line) * k;
      const a = when ? measure({ voice: "body", extra: { weight: 700 } }, size, Infinity, box.w, "when") : null;
      const b = where ? measure({ voice: "body" }, size, Infinity, box.w, "where") : null;
      const both = a && b ? a.width + b.width + size * 2 : 0;
      const beside = both > 0 && both <= box.w && a!.lines.length + b!.lines.length === 2;
      return { beside, both, size, a, b, height: beside ? Math.max(a!.height, b!.height) : (a?.height ?? 0) + (b?.height ?? 0) };
    };
    const heights = (k: number) => live.map((line, index) => {
      const gap = index < live.length - 1 ? (line.gap ?? 0.03) * u * Math.min(1, k + 0.15) : 0;
      if (line.word === "headline") return gap;
      if (line.shape) return line.h! * u * k + gap;
      if (line.facts) return facts(line, k).height + gap;
      const pad = line.label ? (line.size ?? 0.036) * u * k * 0.5 : 0;
      return measure(line, (line.size ?? 0.036) * u * k).height + gap + pad;
    });
    const total = (k: number) => heights(k).reduce((sum, height) => sum + height, 0);
    const headline = live.find((line) => line.word === "headline");
    const headSize = (room: number) => layoutText({ ...this.voice(headline!.voice ?? "display"), ...headline!.extra, text: words.headline, size: (headline!.size ?? 0.2) * u, fit: true }, box.w, Math.max(u * 0.05, room), this.ruler).size;
    // The other lines give way only when the headline would become much smaller than it could be.
    const goal = headline ? headSize(box.h * 0.6) * 0.74 : 0;
    let k = 1;
    while (k > 0.6 && (total(k) > box.h * (headline ? 0.8 : 1) || (headline && headSize(box.h - total(k)) < goal))) k *= 0.95;
    while (k > 0.2 && total(k) > box.h * (headline ? 0.8 : 1)) k *= 0.95;
    const others = total(k);
    const head = headline && measure({ ...headline, voice: headline.voice ?? "display" }, (headline.size ?? 0.2) * u, Math.max(u * 0.05, box.h - others));
    const height = others + (head?.height ?? 0);
    const start = valign === "top" ? box.y : valign === "bottom" ? box.y + box.h - height : box.y + (box.h - height) / 2;
    let y = start;
    let width = 0;
    const given = heights(k);
    live.forEach((line, index) => {
      const gap = index < live.length - 1 ? (line.gap ?? 0.03) * u * Math.min(1, k + 0.15) : 0;
      if (line.shape) {
        const [w, h] = [Math.min(line.w! * u, box.w), line.h! * u * k];
        this.shape(`divider-${index}`, line.shape, { x: align === "left" ? box.x : align === "right" ? box.x + box.w - w : box.x + (box.w - w) / 2, y, w, h }, line.paint ?? accent);
      } else if (line.facts) {
        const { beside, both, size, a, b, height: h } = facts(line, k);
        const paint = line.paint ?? ink;
        if (beside) {
          const x = align === "left" ? box.x : align === "right" ? box.x + box.w - both : box.x + (box.w - both) / 2;
          this.text("when", "when", { x, y, w: a!.width + 1, h: h + 1 }, size, { weight: 700, paint });
          this.shape("facts-line", "line", { x: x + a!.width + size * 0.95, y: y + h * 0.14, w: size * 0.1, h: h * 0.72 }, accent);
          this.text("where", "where", { x: x + a!.width + size * 2, y, w: b!.width + 1, h: h + 1 }, size, { paint });
        } else {
          if (a) this.text("when", "when", { x: box.x, y, w: box.w, h: a.height + 1 }, size, { align, weight: 700, paint });
          if (b) this.text("where", "where", { x: box.x, y: y + (a?.height ?? 0), w: box.w, h: b.height + 1 }, size, { align, paint });
        }
        width = box.w;
      } else {
        const isHead = line === headline;
        const pad = line.label ? (line.size ?? 0.036) * u * k * 0.25 : 0;
        const laid = isHead ? head! : measure(line, (line.size ?? 0.036) * u * k);
        width = Math.max(width, laid.width);
        const shift = line.label ? (align === "left" ? laid.size * 0.5 : align === "right" ? -laid.size * 0.5 : 0) : 0;
        this.text(line.word!, line.word!, { x: box.x + shift, y: y + pad, w: box.w, h: laid.height + 1 }, isHead ? (headline.size ?? 0.2) * u : laid.size, {
          voice: line.voice ?? (isHead ? "display" : "body"), align, paint: line.paint ?? (line.voice === "label" || line.voice === "script" ? accent : ink), label: line.label, ...line.extra,
        });
      }
      y += line === headline ? head!.height + gap : given[index];
    });
    return { y: start, h: height, w: width, bottom: start + height };
  }

  /** The bottom line, with the logo beside it when `withLogo` is set. */
  foot(box: Box, { align = "center", on = this.colors.bg, ink = this.inkOn(on).ink, withLogo = false }: { align?: "left" | "center" | "right"; on?: string; ink?: string; withLogo?: boolean } = {}) {
    const full = this.u * 0.027;
    const logo = withLogo && this.showLogo ? box.h : 0;
    const gap = logo ? full * 0.7 : 0;
    const text = this.words.footer;
    const room = box.w - logo - gap;
    // One line, however long the handles are.
    const long = layoutText({ ...this.voice("body"), weight: 700, text, size: full }, Infinity, box.h, this.ruler).width + 2;
    const size = full * Math.min(1, room / long);
    const wide = Math.min(room, long);
    const start = align === "left" ? box.x : align === "right" ? box.x + box.w - wide - logo - gap : box.x + (box.w - wide - logo - gap) / 2;
    if (logo) this.logo(start, box.y, logo);
    this.text("footer", "footer", { x: start + logo + gap, y: box.y, w: wide + 2, h: box.h }, size, { align: "left", weight: 700, paint: ink });
  }
}

export const HOW_MANY_SCHEMES = PALETTES.length * SCHEMES;
export { fade, mix };
