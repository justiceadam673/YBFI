import type { PatternKey } from "./patterns";

/** A finished size. `print` is the size on paper in millimetres; those are drawn at about 300 dots an inch. */
export interface Format {
  key: string;
  label: string;
  group: "Social media" | "Print and cards" | "Screens";
  width: number;
  height: number;
  print?: [number, number];
}

export const FORMATS: Format[] = [
  { key: "square", label: "Square post", group: "Social media", width: 1080, height: 1080 },
  { key: "portrait", label: "Flyer post", group: "Social media", width: 1080, height: 1350 },
  { key: "story", label: "Status or story", group: "Social media", width: 1080, height: 1920 },
  { key: "cover", label: "Facebook cover", group: "Social media", width: 1640, height: 924 },
  { key: "a5", label: "A5 flyer", group: "Print and cards", width: 1748, height: 2480, print: [148, 210] },
  { key: "a4", label: "A4 poster", group: "Print and cards", width: 2480, height: 3508, print: [210, 297] },
  { key: "a4-wide", label: "A4 certificate", group: "Print and cards", width: 3508, height: 2480, print: [297, 210] },
  { key: "postcard", label: "Postcard", group: "Print and cards", width: 1800, height: 1200, print: [152.4, 101.6] },
  { key: "postcard-tall", label: "Tall postcard", group: "Print and cards", width: 1200, height: 1800, print: [101.6, 152.4] },
  { key: "card", label: "Greeting card", group: "Print and cards", width: 1500, height: 2100, print: [127, 177.8] },
  { key: "invite", label: "Square invitation", group: "Print and cards", width: 1500, height: 1500, print: [127, 127] },
  { key: "business", label: "Business card", group: "Print and cards", width: 1050, height: 600, print: [88.9, 50.8] },
  { key: "bookmark", label: "Bookmark", group: "Print and cards", width: 600, height: 1800, print: [50.8, 152.4] },
  { key: "wide", label: "YouTube cover", group: "Screens", width: 1280, height: 720 },
  { key: "slide", label: "Projector slide", group: "Screens", width: 1920, height: 1080 },
  { key: "banner", label: "Wide banner", group: "Screens", width: 2400, height: 800 },
];
export const formatOf = (key: string) => FORMATS.find((format) => format.key === key) ?? FORMATS[0];

/** What fills a background, a shape or letters. Colours may end in two digits for how solid they are. */
export type Paint =
  | { type: "solid"; color: string }
  | { type: "gradient"; colors: string[]; angle: number; round?: boolean }
  | { type: "foil"; metal: MetalKey }
  | { type: "pattern"; pattern: PatternKey; base: string; colors: string[]; size: number; angle: number; seed: number };

export type MetalKey = "gold" | "rose" | "silver" | "bronze";

export interface Shadow {
  color: string;
  blur: number;
  x: number;
  y: number;
}

/** The words a design can hold. Every layout places the ones that are filled in. */
export interface Words {
  kicker: string;
  headline: string;
  detail: string;
  when: string;
  where: string;
  name: string;
  footer: string;
}
export type WordKey = keyof Words;

interface Common {
  id: string;
  /** The centre, and the size before turning. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** In degrees. */
  angle: number;
  opacity: number;
  hidden?: boolean;
  locked?: boolean;
  /** Placed by a layout. The same key in another layout is the same part of the design. */
  part?: string;
  /** Changed by hand, so a layout no longer moves or restyles it. */
  touched?: boolean;
  shadow?: Shadow;
}

export interface TextElement extends Common {
  kind: "text";
  text: string;
  /** The word field this shows, so both stay the same. */
  word?: WordKey;
  font: string;
  weight: number;
  /** The largest size. With `fit`, the letters shrink until everything is inside the box. */
  size: number;
  fit?: boolean;
  paint: Paint;
  align: "left" | "center" | "right";
  valign: "top" | "middle" | "bottom";
  caps?: boolean;
  /** Space between letters and between lines, as a share of the size. */
  spacing: number;
  leading: number;
  /** Bends the line, from -100 (smile) to 100 (arch). */
  curve?: number;
  outline?: { color: string; width: number; hollow?: boolean };
  /** A solid block behind the letters, going down to the right. */
  lift?: { color: string; depth: number };
  label?: { color: string; round: number };
}

export interface ShapeElement extends Common {
  kind: "shape";
  /** A key in SHAPES, or empty for `path`. */
  shape: string;
  path?: { d: string; box: number };
  fill: Paint | null;
  stroke: { color: string; width: number; dash?: "dots" | "dashes" } | null;
  /** Corner radius, for rectangles. */
  radius?: number;
}

export interface PhotoLook {
  filter: FilterKey;
  brightness: number;
  contrast: number;
  colour: number;
  warmth: number;
}
export type FilterKey = "none" | "mono" | "warm" | "cool" | "faded" | "vivid" | "duo" | "sepia";

export interface PhotoElement extends Common, PhotoLook {
  kind: "photo";
  /** A key in the picture store. Without one, `empty` is shown. */
  asset: string | null;
  empty?: Paint;
  shape: string;
  radius?: number;
  zoom: number;
  /** Which part of the photo stays in view, from 0 (left or top) to 1. */
  focusX: number;
  focusY: number;
  flip?: boolean;
  border?: { color: string; width: number };
  duo?: [string, string];
}

export type BrushKey = "pen" | "marker" | "brush" | "neon" | "dots" | "dashes" | "stars" | "leaves" | "flames" | "hearts" | "crosses" | "petals";

export interface Stroke {
  brush: BrushKey;
  color: string;
  width: number;
  /** x, y, x, y... in the drawing's own box. */
  points: number[];
  /** How many times the stroke is repeated around the centre, and whether each is mirrored. */
  petals: number;
  mirror: boolean;
  /** Repeats the stroke all over the page, this far apart. 0 draws it once. */
  tile: number;
}

export interface DrawingElement extends Common {
  kind: "drawing";
  strokes: Stroke[];
  /** The size of the page it was drawn on. */
  box: [number, number];
}

export type DesignElement = TextElement | ShapeElement | PhotoElement | DrawingElement;

export interface Recipe {
  layout: number;
  palette: number;
  scheme: number;
  fonts: number;
  pattern: number;
  /** Small choices inside a layout: sizes, sides, turns. */
  variant: number;
  /** Dark, main, accent, second and light, chosen by hand instead of the palette. */
  colors?: string[];
}

export interface Design {
  format: string;
  background: Paint;
  /** Chosen by hand, so new words or photos don't change it back. */
  ownBackground?: boolean;
  /** From the back to the front. */
  elements: DesignElement[];
  recipe: Recipe;
  words: Words;
  photos: string[];
  showLogo: boolean;
}

export const NORMAL_LOOK: PhotoLook = { filter: "none", brightness: 0, contrast: 0, colour: 0, warmth: 0 };
export const solid = (color: string): Paint => ({ type: "solid", color });
export const newElementId = () => Math.random().toString(36).slice(2, 10);
