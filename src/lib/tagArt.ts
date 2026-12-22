import { FLAME_PATH } from "@/lib/flame";

export const ART_WIDTH = 350;
export const ART_HEIGHT = 620;

export interface TagPalette {
  /** Fills the whole background. */
  base: string;
  /** Text placed straight on the base. */
  onBase: string;
  /** The band that carries the role, and the text on it. */
  accent: string;
  onAccent: string;
  shapes: string[];
}

export interface ArtShape {
  d: string;
  fill: string;
  transform?: string;
}

export interface TagArt {
  palette: TagPalette;
  shapes: ArtShape[];
  /** The corners of the photo, as a CSS border radius. */
  photoShape: string;
}

export const ROUNDED_PHOTO = "44px";

export const BLUE = "#1023d5";
export const FLAME = "#fab300";
export const SKY = "#bbd7fb";
export const INK = "#0a0d24";
export const WHITE = "#ffffff";
export const CORAL = "#ff5c3d";
export const PINE = "#00604c";
export const MINT = "#86e3c3";
export const PLUM = "#4b1261";

/** Changing this list, or `designs` below, changes the design of every tag nobody has chosen one for. */
export const palettes: TagPalette[] = [
  { base: BLUE, onBase: WHITE, accent: FLAME, onAccent: INK, shapes: [FLAME, SKY, "#3d50ff", WHITE] },
  { base: FLAME, onBase: INK, accent: BLUE, onAccent: WHITE, shapes: [BLUE, "#ffd769", CORAL, INK] },
  { base: SKY, onBase: INK, accent: BLUE, onAccent: WHITE, shapes: [BLUE, WHITE, FLAME, "#8db9f5"] },
  { base: INK, onBase: WHITE, accent: FLAME, onAccent: INK, shapes: [BLUE, FLAME, SKY, "#232a5c"] },
  { base: CORAL, onBase: INK, accent: INK, onAccent: WHITE, shapes: [FLAME, INK, "#ff9a7f", SKY] },
  { base: PINE, onBase: WHITE, accent: MINT, onAccent: INK, shapes: [MINT, FLAME, "#008a6b", WHITE] },
  { base: PLUM, onBase: WHITE, accent: CORAL, onAccent: INK, shapes: [CORAL, FLAME, "#7a2b99", SKY] },
];

export type Random = () => number;

/** Always gives the same numbers for the same text, so a tag looks the same everywhere it is opened. */
export const seededRandom = (seed: string): Random => {
  let state = 2166136261;
  for (const letter of seed) state = Math.imul(state ^ letter.charCodeAt(0), 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
};

export const between = (random: Random, low: number, high: number) => low + random() * (high - low);
export const whole = (random: Random, low: number, high: number) => Math.floor(between(random, low, high + 1));
export const pick = <T,>(random: Random, items: T[]) => items[Math.floor(random() * items.length)];
export const round = (value: number) => Math.round(value * 10) / 10;

export const circle = (x: number, y: number, r: number) =>
  `M${round(x - r)} ${round(y)}a${round(r)} ${round(r)} 0 1 0 ${round(r * 2)} 0a${round(r)} ${round(r)} 0 1 0 ${round(-r * 2)} 0Z`;

/** The flame, which is 100 by 170, placed by its centre. */
const flameAt = (x: number, y: number, scale: number, angle: number) =>
  `translate(${round(x)} ${round(y)}) rotate(${round(angle)}) scale(${scale.toFixed(3)}) translate(-50 -85)`;

export type Design = (random: Random, colours: string[], base: string) => ArtShape[];

/** Flames inside flames, spreading from one point. */
const echo: Design = (random, colours, base) => {
  const x = between(random, 60, 290);
  const y = between(random, 120, 300);
  const angle = between(random, -55, 55);
  const rings = whole(random, 6, 9);
  const order = [...colours.slice(0, 3), base];
  return Array.from({ length: rings }, (_, index) => ({
    d: FLAME_PATH,
    fill: order[index % order.length],
    transform: flameAt(x, y, 5.2 * (1 - index / rings), angle),
  }));
};

/** Beams of light from behind the photo. */
const rays: Design = (random, colours) => {
  const x = between(random, 90, 260);
  const y = between(random, 170, 260);
  const count = whole(random, 11, 18);
  const step = (Math.PI * 2) / count;
  const start = random() * step;
  const share = between(random, 0.38, 0.62);
  const point = (angle: number) => `${round(x + Math.cos(angle) * 700)} ${round(y + Math.sin(angle) * 700)}`;
  const beams = Array.from({ length: count }, (_, index) => {
    const from = start + index * step;
    return { d: `M${round(x)} ${round(y)}L${point(from)}L${point(from + step * share)}Z`, fill: colours[index % 3] };
  });
  return [...beams, { d: circle(x, y, between(random, 120, 160)), fill: colours[whole(random, 0, 2)] }];
};

/** A wall of quarter circles and leaves, each turned its own way. */
const mosaic: Design = (random, colours, base) => {
  const columns = pick(random, [4, 5]);
  const size = ART_WIDTH / columns;
  const shapes: ArtShape[] = [];
  for (let row = 0; row * size < ART_HEIGHT; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const x = round(column * size);
      const y = round(row * size);
      const s = round(size);
      const [back, front] = [pick(random, [...colours, base, base]), pick(random, [...colours, base])];
      shapes.push({ d: `M${x} ${y}h${s + 0.5}v${s + 0.5}h${-s - 0.5}Z`, fill: back });
      if (front === back) continue;
      const quarter = `M0 0H${s}A${s} ${s} 0 0 1 0 ${s}Z`;
      const leaf = `M0 0A${s} ${s} 0 0 1 ${s} ${s}A${s} ${s} 0 0 1 0 0Z`;
      const turn = whole(random, 0, 3) * 90;
      shapes.push({
        d: pick(random, [quarter, quarter, leaf]),
        fill: front,
        transform: `translate(${x} ${y}) rotate(${turn} ${round(size / 2)} ${round(size / 2)})`,
      });
    }
  }
  return shapes;
};

/** Petals of flame around a centre. */
const bloom: Design = (random, colours, base) => {
  const x = between(random, 110, 240);
  const y = between(random, 170, 250);
  const start = random() * 360;
  const ring = (count: number, distance: number, scale: number, fill: string, shift: number) =>
    Array.from({ length: count }, (_, index) => {
      const angle = start + shift + (index * 360) / count;
      const radians = (angle * Math.PI) / 180;
      return {
        d: FLAME_PATH,
        fill,
        transform: flameAt(x + Math.sin(radians) * distance, y - Math.cos(radians) * distance, scale, angle),
      };
    });
  const count = whole(random, 7, 11);
  const half = 180 / count;
  return [
    ...ring(count, 260, 1.9, colours[2], half),
    ...ring(count, 175, 1.5, colours[0], 0),
    ...ring(count, 110, 1.05, colours[1], half),
    { d: circle(x, y, 60), fill: base },
  ];
};

/** Rolling bands, like hills or water. */
const tide: Design = (random, colours, base) => {
  const order = [...colours.slice(0, 3), base];
  const bands = whole(random, 7, 10);
  const wave = between(random, 150, 330);
  const height = between(random, 18, 46);
  const drift = between(random, -0.5, 0.5);
  return Array.from({ length: bands }, (_, index) => {
    const top = 20 + (index * ART_HEIGHT) / bands;
    const phase = index * between(random, 0.5, 1.4) + random();
    const points = Array.from({ length: 36 }, (_, step) => {
      const x = step * 10;
      return `${x} ${round(top + x * drift + Math.sin((x / wave) * Math.PI * 2 + phase) * height)}`;
    });
    return { d: `M${points.join("L")}V900H0Z`, fill: order[index % order.length] };
  });
};

/** Rounded beams crossing at an angle. */
const sparks: Design = (random, colours) => {
  const angle = pick(random, [-1, 1]) * between(random, 28, 62);
  const width = between(random, 26, 44);
  const shapes: ArtShape[] = [];
  for (let lane = -12; lane <= 14; lane += 1) {
    let x = between(random, -420, -300);
    while (x < 520) {
      const length = between(random, 60, 260);
      const y = lane * width;
      const r = round(width * 0.42);
      shapes.push({
        d: `M${round(x)} ${round(y - r)}h${round(length)}a${r} ${r} 0 0 1 0 ${r * 2}h${round(-length)}a${r} ${r} 0 0 1 0 ${-r * 2}Z`,
        fill: pick(random, colours),
        transform: `translate(175 230) rotate(${round(angle)})`,
      });
      x += length + width + between(random, 20, 130);
    }
  }
  return shapes;
};

export const designs = [echo, rays, mosaic, bloom, tide, sparks];

/** Draws a background from any text. A participant's code gives them a design of their own. */
export const makeTagArt = (seed: string): TagArt => {
  const random = seededRandom(seed);
  const palette = pick(random, palettes);
  const design = pick(random, designs);
  return { palette, shapes: design(random, palette.shapes, palette.base), photoShape: ROUNDED_PHOTO };
};
