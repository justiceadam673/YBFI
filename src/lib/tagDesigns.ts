import {
  ART_WIDTH,
  BLUE,
  CORAL,
  FLAME,
  INK,
  MINT,
  PINE,
  PLUM,
  ROUNDED_PHOTO,
  SKY,
  WHITE,
  between,
  circle,
  designs as classicDesigns,
  makeTagArt,
  palettes as classicPalettes,
  pick,
  round,
  seededRandom,
  whole,
  type ArtShape,
  type Design,
  type TagArt,
  type TagPalette,
} from "@/lib/tagArt";

/*
 * The 1,000 designs people can choose from: 20 patterns in 25 colour sets, each drawn in 2 ways.
 * A tag stores only the number of its design, so never reorder or remove patterns or colour sets.
 */

/** The part of the artwork that shows behind the photo, with some room to spare. */
const DEPTH = 330;

const rect = (x: number, y: number, width: number, height: number) =>
  `M${round(x)} ${round(y)}h${round(width)}v${round(height)}h${round(-width)}Z`;

const polygon = (points: [number, number][]) => `M${points.map(([x, y]) => `${round(x)} ${round(y)}`).join("L")}Z`;

/** Half a disc, standing on its flat side at (x, y). */
const dome = (x: number, y: number, r: number) => `M${round(x - r)} ${round(y)}a${round(r)} ${round(r)} 0 0 1 ${round(r * 2)} 0Z`;

const dots: Design = (random, colours) => {
  const step = between(random, 26, 44);
  const focusX = between(random, 0, ART_WIDTH);
  const focusY = between(random, 0, 240);
  const shapes: ArtShape[] = [];
  for (let row = 0; row * step < DEPTH; row += 1) {
    for (let column = -1; column * step < ART_WIDTH + step; column += 1) {
      const x = (column + (row % 2) / 2) * step;
      const y = row * step;
      const far = Math.min(1, Math.hypot(x - focusX, y - focusY) / 330);
      shapes.push({ d: circle(x, y, step * (0.52 - far * 0.38)), fill: colours[(row + column + 2) % 7 === 0 ? 1 : 0] });
    }
  }
  return shapes;
};

const stripes: Design = (random, colours, base) => {
  const angle = pick(random, [-1, 1]) * between(random, 20, 65);
  const shapes: ArtShape[] = [];
  let x = -420;
  for (let index = 0; x < 420; index += 1) {
    const width = between(random, 12, 58);
    shapes.push({ d: rect(x, -420, width + 0.5, 840), fill: [...colours, base][index % (colours.length + 1)], transform: `translate(175 130) rotate(${round(angle)})` });
    x += width;
  }
  return shapes;
};

const checks: Design = (random, colours, base) => {
  const size = between(random, 34, 62);
  const angle = pick(random, [0, 45, between(random, 8, 30)]);
  const shapes: ArtShape[] = [];
  for (let row = -8; row < 8; row += 1) {
    for (let column = -8; column < 8; column += 1) {
      const light = (row + column) % 2 === 0;
      const fill = light ? colours[0] : random() < 0.22 ? pick(random, colours.slice(1)) : base;
      if (fill !== base) shapes.push({ d: rect(column * size, row * size, size + 0.4, size + 0.4), fill, transform: `translate(175 130) rotate(${round(angle)})` });
    }
  }
  return shapes;
};

const triangles: Design = (random, colours, base) => {
  const side = ART_WIDTH / pick(random, [4, 5, 6]);
  const height = side * 0.87;
  const shapes: ArtShape[] = [];
  for (let row = 0; row * height < DEPTH; row += 1) {
    for (let column = -1; column * (side / 2) < ART_WIDTH + side; column += 1) {
      const x = column * (side / 2);
      const [top, bottom] = [row * height, (row + 1) * height];
      const up = (row + column) % 2 === 0;
      const fill = pick(random, [...colours, base]);
      shapes.push({ d: polygon(up ? [[x, bottom], [x + side, bottom], [x + side / 2, top]] : [[x, top], [x + side, top], [x + side / 2, bottom]]), fill });
    }
  }
  return shapes;
};

const arches: Design = (random, colours, base) => {
  const columns = pick(random, [3, 4, 5]);
  const r = ART_WIDTH / columns / 2;
  const shapes: ArtShape[] = [];
  for (let row = 1; (row - 1) * r < DEPTH; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const x = (column * 2 + 1) * r;
      const order = [...colours.slice(0, 3), base];
      const shift = whole(random, 0, 3);
      [1, 0.74, 0.48, 0.22].forEach((scale, ring) => shapes.push({ d: dome(x, row * r, r * scale), fill: order[(ring + shift) % 4] }));
    }
  }
  return shapes;
};

const rings: Design = (random, colours, base) => {
  const shapes: ArtShape[] = [];
  const centres = whole(random, 1, 3);
  for (let index = 0; index < centres; index += 1) {
    const x = centres === 1 ? between(random, 60, 290) : (index + 0.5) * (ART_WIDTH / centres) + between(random, -40, 40);
    const y = between(random, 10, 230);
    const gap = between(random, 20, 34);
    const count = centres === 1 ? 14 : 7;
    const order = [colours[index % 4], base, colours[(index + 1) % 4], base];
    for (let ring = count; ring > 0; ring -= 1) shapes.push({ d: circle(x, y, ring * gap), fill: order[ring % 4] });
  }
  return shapes;
};

const honeycomb: Design = (random, colours, base) => {
  const r = between(random, 24, 42);
  const width = r * Math.sqrt(3);
  const shapes: ArtShape[] = [];
  for (let row = 0; row * r * 1.5 < DEPTH; row += 1) {
    for (let column = -1; column * width < ART_WIDTH + width; column += 1) {
      const x = (column + (row % 2) / 2) * width;
      const y = row * r * 1.5;
      const fill = pick(random, [...colours, colours[0], base]);
      if (fill === base) continue;
      const corners = Array.from({ length: 6 }, (_, corner): [number, number] => {
        const angle = (Math.PI / 3) * corner + Math.PI / 6;
        return [x + Math.cos(angle) * r * 0.92, y + Math.sin(angle) * r * 0.92];
      });
      shapes.push({ d: polygon(corners), fill });
    }
  }
  return shapes;
};

const scales: Design = (random, colours, base) => {
  const r = ART_WIDTH / pick(random, [6, 8, 10]);
  const shapes: ArtShape[] = [];
  const order = [...colours, base];
  const shift = whole(random, 0, 4);
  for (let row = Math.ceil(DEPTH / r); row >= 0; row -= 1) {
    for (let column = -1; column * r * 2 < ART_WIDTH + r * 2; column += 1) {
      const x = column * r * 2 + (row % 2) * r;
      shapes.push({ d: circle(x, row * r, r), fill: order[(row + shift) % order.length] });
      shapes.push({ d: circle(x, row * r, r * 0.5), fill: order[(row + shift + 1) % order.length] });
    }
  }
  return shapes;
};

const zigzag: Design = (random, colours, base) => {
  const teeth = whole(random, 3, 8);
  const step = ART_WIDTH / teeth / 2;
  const rise = between(random, 18, 52);
  const thick = between(random, 18, 38);
  const order = [...colours, base];
  const shapes: ArtShape[] = [];
  for (let band = 0; band * thick < DEPTH + rise; band += 1) {
    const top = band * thick - rise;
    const edge = Array.from({ length: teeth * 2 + 1 }, (_, index): [number, number] => [index * step, top + (index % 2) * rise]);
    shapes.push({ d: polygon([...edge, [ART_WIDTH, 620], [0, 620]]), fill: order[band % order.length] });
  }
  return shapes;
};

const confetti: Design = (random, colours) => {
  const cell = between(random, 30, 42);
  const shapes: ArtShape[] = [];
  for (let y = 0; y < DEPTH; y += cell) {
    for (let x = 0; x < ART_WIDTH + cell; x += cell) {
      const s = between(random, 9, 19);
      const kind = pick(random, [circle(0, 0, s * 0.8), rect(-s, -s / 2.6, s * 2, s / 1.3), polygon([[0, -s], [s, s * 0.8], [-s, s * 0.8]]), dome(0, s / 2, s)]);
      shapes.push({
        d: kind,
        fill: pick(random, colours),
        transform: `translate(${round(x + between(random, -8, 8))} ${round(y + between(random, -8, 8))}) rotate(${whole(random, 0, 359)})`,
      });
    }
  }
  return shapes;
};

const sparkles: Design = (random, colours) => {
  const step = between(random, 46, 74);
  const shapes: ArtShape[] = [];
  for (let row = 0; row * step < DEPTH; row += 1) {
    for (let column = -1; column * step < ART_WIDTH + step; column += 1) {
      const x = round((column + (row % 2) / 2) * step);
      const y = round(row * step);
      const s = round(step * pick(random, [0.28, 0.42, 0.6]));
      shapes.push({ d: `M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}Z`, fill: pick(random, colours) });
    }
  }
  return shapes;
};

/** Large soft shapes that overlap at the edges. */
const pebbles: Design = (random, colours) =>
  Array.from({ length: whole(random, 7, 11) }, (_, index) => {
    const x = between(random, 0, ART_WIDTH);
    const y = between(random, 0, 250);
    const size = between(random, 50, 125);
    const corners = 7;
    const points = Array.from({ length: corners }, (_, corner) => {
      const angle = (corner / corners) * Math.PI * 2;
      const r = size * between(random, 0.7, 1.1);
      return [x + Math.cos(angle) * r, y + Math.sin(angle) * r];
    });
    const middle = (a: number[], b: number[]) => `${round((a[0] + b[0]) / 2)} ${round((a[1] + b[1]) / 2)}`;
    const curve = points.map((point, corner) => `Q${round(point[0])} ${round(point[1])} ${middle(point, points[(corner + 1) % corners])}`).join("");
    return { d: `M${middle(points[corners - 1], points[0])}${curve}Z`, fill: colours[index % colours.length] };
  });

const weave: Design = (random, colours) => {
  const size = between(random, 44, 72);
  const bars = pick(random, [2, 3]);
  const thick = size / bars;
  const shapes: ArtShape[] = [];
  for (let row = 0; row * size < DEPTH; row += 1) {
    for (let column = 0; column * size < ART_WIDTH; column += 1) {
      const across = (row + column) % 2 === 0;
      for (let bar = 0; bar < bars; bar += 1) {
        const offset = bar * thick + thick * 0.12;
        const [x, y] = [column * size, row * size];
        shapes.push({
          d: across ? rect(x, y + offset, size, thick * 0.76) : rect(x + offset, y, thick * 0.76, size),
          fill: across ? colours[bar % 2] : colours[2 + (bar % 2)],
        });
      }
    }
  }
  return shapes;
};

/** Buildings with lit windows, for a foundation of builders. */
const city: Design = (random, colours) => {
  const shapes: ArtShape[] = [{ d: circle(between(random, 40, 310), between(random, 30, 80), between(random, 24, 46)), fill: colours[1] }];
  for (const [layer, low, high] of [[0, 20, 110], [1, 90, 170]] as const) {
    let x = -10;
    while (x < ART_WIDTH) {
      const width = between(random, 30, 64);
      const top = between(random, low, high);
      const wall = layer ? colours[whole(random, 0, 1) * 3] : colours[2];
      shapes.push({ d: rect(x, top, width + 0.5, 620 - top), fill: wall });
      const roof = whole(random, 0, 2);
      if (roof === 1) shapes.push({ d: dome(x + width / 2, top + 0.5, width / 2), fill: wall });
      if (roof === 2) shapes.push({ d: polygon([[x, top + 0.5], [x + width, top + 0.5], [x + width / 2, top - width / 2]]), fill: wall });
      const light = wall === colours[1] ? colours[0] : colours[1];
      for (let y = top + 12; y < 240; y += 20) {
        for (let left = x + 8; left < x + width - 10; left += 14) if (random() < 0.6) shapes.push({ d: rect(left, y, 7, 10), fill: light });
      }
      x += width;
    }
  }
  return shapes;
};

export const patterns: { name: string; draw: Design }[] = [
  { name: "Flames", draw: classicDesigns[0] },
  { name: "Rays", draw: classicDesigns[1] },
  { name: "Mosaic", draw: classicDesigns[2] },
  { name: "Bloom", draw: classicDesigns[3] },
  { name: "Waves", draw: classicDesigns[4] },
  { name: "Beams", draw: classicDesigns[5] },
  { name: "Dots", draw: dots },
  { name: "Stripes", draw: stripes },
  { name: "Checks", draw: checks },
  { name: "Triangles", draw: triangles },
  { name: "Arches", draw: arches },
  { name: "Rings", draw: rings },
  { name: "Honeycomb", draw: honeycomb },
  { name: "Scales", draw: scales },
  { name: "Zigzag", draw: zigzag },
  { name: "Confetti", draw: confetti },
  { name: "Sparkles", draw: sparkles },
  { name: "Pebbles", draw: pebbles },
  { name: "Weave", draw: weave },
  { name: "City", draw: city },
];

export const colourNames = ["Blue", "Gold", "Red and orange", "Pink", "Purple", "Green", "Light", "Dark"] as const;
export type ColourName = (typeof colourNames)[number];

const CREAM = "#fff3d6";
const NAVY = "#0b1a5e";
const ROSE = "#ff8fb8";
const BERRY = "#b3124f";
const LIME = "#c8f04b";
const TEAL = "#007c89";
const LILAC = "#d3c1ff";
const WINE = "#5c0a26";
const RUST = "#b83a12";

const [blue, gold, sky, ink, coral, pine, plum] = classicPalettes;

export const colourSets: { colour: ColourName; palette: TagPalette }[] = [
  { colour: "Blue", palette: blue },
  { colour: "Gold", palette: gold },
  { colour: "Blue", palette: sky },
  { colour: "Dark", palette: ink },
  { colour: "Red and orange", palette: coral },
  { colour: "Green", palette: pine },
  { colour: "Purple", palette: plum },
  { colour: "Blue", palette: { base: NAVY, onBase: WHITE, accent: SKY, onAccent: INK, shapes: [BLUE, SKY, FLAME, "#3a55c9"] } },
  { colour: "Blue", palette: { base: TEAL, onBase: WHITE, accent: CREAM, onAccent: INK, shapes: [CREAM, FLAME, "#29b3bd", NAVY] } },
  { colour: "Blue", palette: { base: BLUE, onBase: WHITE, accent: ROSE, onAccent: INK, shapes: [ROSE, WHITE, "#5b6dff", NAVY] } },
  { colour: "Gold", palette: { base: FLAME, onBase: INK, accent: PLUM, onAccent: WHITE, shapes: [PLUM, WHITE, ROSE, CORAL] } },
  { colour: "Gold", palette: { base: "#ffd54a", onBase: INK, accent: PINE, onAccent: WHITE, shapes: [PINE, CREAM, CORAL, "#f0a500"] } },
  { colour: "Red and orange", palette: { base: RUST, onBase: WHITE, accent: CREAM, onAccent: INK, shapes: [CREAM, FLAME, "#e86a3a", WINE] } },
  { colour: "Red and orange", palette: { base: WINE, onBase: WHITE, accent: FLAME, onAccent: INK, shapes: [FLAME, CORAL, "#8f1d40", CREAM] } },
  { colour: "Red and orange", palette: { base: "#ff8a3c", onBase: INK, accent: NAVY, onAccent: WHITE, shapes: [NAVY, CREAM, "#ffc48a", BLUE] } },
  { colour: "Pink", palette: { base: ROSE, onBase: INK, accent: BLUE, onAccent: WHITE, shapes: [BLUE, WHITE, "#ffc3da", BERRY] } },
  { colour: "Pink", palette: { base: BERRY, onBase: WHITE, accent: SKY, onAccent: INK, shapes: [SKY, ROSE, "#d93a75", FLAME] } },
  { colour: "Purple", palette: { base: LILAC, onBase: INK, accent: PLUM, onAccent: WHITE, shapes: [PLUM, WHITE, CORAL, "#a98cf5"] } },
  { colour: "Purple", palette: { base: "#5227c9", onBase: WHITE, accent: LIME, onAccent: INK, shapes: [LIME, LILAC, "#7d58ec", WHITE] } },
  { colour: "Green", palette: { base: LIME, onBase: INK, accent: INK, onAccent: WHITE, shapes: [INK, WHITE, "#8fc21a", BLUE] } },
  { colour: "Green", palette: { base: MINT, onBase: INK, accent: PINE, onAccent: WHITE, shapes: [PINE, WHITE, FLAME, "#4cc49d"] } },
  { colour: "Light", palette: { base: WHITE, onBase: INK, accent: BLUE, onAccent: WHITE, shapes: [BLUE, FLAME, SKY, INK] } },
  { colour: "Light", palette: { base: CREAM, onBase: INK, accent: CORAL, onAccent: INK, shapes: [CORAL, FLAME, PINE, "#ffd9a0"] } },
  { colour: "Dark", palette: { base: INK, onBase: WHITE, accent: LIME, onAccent: INK, shapes: [LIME, "#3b4170", WHITE, "#5227c9"] } },
  { colour: "Dark", palette: { base: "#1d1d22", onBase: WHITE, accent: CORAL, onAccent: INK, shapes: [CORAL, "#4a4a55", CREAM, ROSE] } },
];

const photoShapes = [ROUNDED_PHOTO, "50%", "96px 96px 30px 30px", "88px 26px 88px 26px"];

export const DESIGN_COUNT = 1000;

/** Which pattern, colour set and version a design number stands for. Neighbours differ in both pattern and colour. */
const parts = (design: number) => {
  const index = design - 1;
  const pattern = index % patterns.length;
  const row = Math.floor(index / patterns.length);
  return { pattern, colourSet: (pattern * 7 + row) % colourSets.length, version: Math.floor(row / colourSets.length) };
};

/** Draws one of the numbered designs, 1 to 1,000. */
export const drawDesign = (design: number): TagArt => {
  const { pattern, colourSet, version } = parts(design);
  const { palette } = colourSets[colourSet];
  const random = seededRandom(`design ${design}`);
  return {
    palette,
    shapes: patterns[pattern].draw(random, palette.shapes, palette.base),
    photoShape: photoShapes[(pattern + colourSet + version * 2) % photoShapes.length],
  };
};

/** The design someone chose, or the one made from their participant code. */
export const tagArtFor = (participantCode: string, design?: number | null) =>
  design ? drawDesign(design) : makeTagArt(participantCode);

/** The numbers of the designs that match. An empty filter matches everything. */
export const findDesigns = (patternName?: string, colour?: string) =>
  Array.from({ length: DESIGN_COUNT }, (_, index) => index + 1).filter((design) => {
    const { pattern, colourSet } = parts(design);
    return (!patternName || patterns[pattern].name === patternName) && (!colour || colourSets[colourSet].colour === colour);
  });

export const describeDesign = (design: number) => {
  const { pattern, colourSet } = parts(design);
  return `${patterns[pattern].name}, ${colourSets[colourSet].colour.toLowerCase()}, number ${design}`;
};
