import { seededRandom, type Random } from "@/lib/tagArt";

/** One pattern fills a W by H area. `s` is the size of one repeat, and colours[0] is the first colour after the base. */
type Draw = (pen: Pen, area: { W: number; H: number; s: number; random: Random; colors: string[] }) => void;

/** Short names for the few canvas steps every pattern is made of. */
class Pen {
  constructor(readonly ctx: CanvasRenderingContext2D) {}
  fill(color: string, draw: (ctx: CanvasRenderingContext2D) => void) {
    this.ctx.beginPath();
    draw(this.ctx);
    this.ctx.fillStyle = color;
    this.ctx.fill();
  }
  line(color: string, width: number, draw: (ctx: CanvasRenderingContext2D) => void) {
    this.ctx.beginPath();
    draw(this.ctx);
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = width;
    this.ctx.stroke();
  }
  dot(color: string, x: number, y: number, r: number) {
    this.fill(color, (ctx) => ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2));
  }
  rect(color: string, x: number, y: number, w: number, h: number) {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x, y, w, h);
  }
  poly(color: string, points: number[]) {
    this.fill(color, (ctx) => {
      for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
      ctx.closePath();
    });
  }
  /** Draws around (x, y), turned and scaled. */
  at(x: number, y: number, angle: number, scale: number, draw: () => void) {
    this.ctx.save();
    this.ctx.translate(x, y);
    this.ctx.rotate(angle);
    this.ctx.scale(scale, scale);
    draw();
    this.ctx.restore();
  }
}

/** Visits every cell of a grid that covers the area, with one extra on each side. */
function grid(W: number, H: number, w: number, h: number, visit: (x: number, y: number, column: number, row: number) => void) {
  for (let row = -1; row * h < H + h; row += 1) for (let column = -1; column * w < W + w; column += 1) visit(column * w, row * h, column, row);
}
const TAU = Math.PI * 2;
const some = (random: Random, colors: string[]) => colors[Math.floor(random() * colors.length)];
const nth = (colors: string[], index: number) => colors[((index % colors.length) + colors.length) % colors.length];

export const leaf = (ctx: CanvasRenderingContext2D, length: number, width: number) => {
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(length * 0.4, -width, length, 0);
  ctx.quadraticCurveTo(length * 0.4, width, 0, 0);
};
export const star = (ctx: CanvasRenderingContext2D, r: number, inner = 0.42, points = 5) => {
  for (let i = 0; i < points * 2; i += 1) {
    const reach = i % 2 ? r * inner : r;
    const turn = (i / points) * Math.PI - Math.PI / 2;
    ctx.lineTo(Math.cos(turn) * reach, Math.sin(turn) * reach);
  }
  ctx.closePath();
};
export const cross = (ctx: CanvasRenderingContext2D, r: number) => {
  ctx.rect(-r * 0.16, -r, r * 0.32, r * 2);
  ctx.rect(-r * 0.62, -r * 0.5, r * 1.24, r * 0.32);
};
export const heart = (ctx: CanvasRenderingContext2D, r: number) => {
  ctx.moveTo(0, r * 0.9);
  ctx.bezierCurveTo(-r * 1.6, -r * 0.2, -r * 0.7, -r * 1.2, 0, -r * 0.4);
  ctx.bezierCurveTo(r * 0.7, -r * 1.2, r * 1.6, -r * 0.2, 0, r * 0.9);
};
const flame = (ctx: CanvasRenderingContext2D, r: number) => {
  ctx.moveTo(0, -r);
  ctx.bezierCurveTo(r * 0.33, -r * 0.69, r * 0.59, -r * 0.34, r * 0.59, 0);
  ctx.bezierCurveTo(r * 0.59, r * 0.34, r * 0.33, r * 0.69, 0, r);
  ctx.bezierCurveTo(-r * 0.33, r * 0.69, -r * 0.59, r * 0.34, -r * 0.59, 0);
  ctx.bezierCurveTo(-r * 0.59, -r * 0.34, -r * 0.33, -r * 0.69, 0, -r);
};

/** One small figure on every point of a staggered grid. */
const scattered = (figure: (pen: Pen, color: string, s: number, random: Random) => void, turn = 0.5): Draw => (pen, { W, H, s, random, colors }) =>
  grid(W, H, s, s * 0.87, (x, y, column, row) => pen.at(x + (row % 2 ? s / 2 : 0), y, (random() - 0.5) * 2 * turn * Math.PI, 1, () => figure(pen, nth(colors, column + row * 2), s, random)));

const wave = (ctx: CanvasRenderingContext2D, W: number, y: number, length: number, height: number, shift = 0) => {
  ctx.moveTo(-length, y);
  for (let x = -length + shift; x < W + length; x += length) ctx.bezierCurveTo(x + length * 0.36, y - height, x + length * 0.64, y + height, x + length, y);
};

const DRAWINGS = {
  dots: { label: "Dots", draw: (pen, { W, H, s, colors }) => grid(W, H, s, s * 0.87, (x, y, column, row) => pen.dot(nth(colors, row % 3 === 0 && column % 3 === 0 ? 1 : 0), x + (row % 2 ? s / 2 : 0), y, s * 0.2)) },
  halftone: { label: "Fading dots", draw: (pen, { W, H, s, random, colors }) => {
    const [cx, cy] = [random() * W, random() < 0.5 ? 0 : H];
    grid(W, H, s * 0.6, s * 0.52, (x, y, _, row) => pen.dot(colors[0], x + (row % 2 ? s * 0.3 : 0), y, s * 0.33 * Math.max(0, 1 - Math.hypot(x - cx, y - cy) / (Math.max(W, H) * 0.8))));
  } },
  stripes: { label: "Stripes", draw: (pen, { W, H, s, colors }) => { for (let x = 0, i = 0; x < W; x += s, i += 1) pen.rect(nth(colors, i), x, 0, s / 2, H); } },
  mixedStripes: { label: "Blanket stripes", draw: (pen, { W, H, s, random, colors }) => { for (let x = 0; x < W; ) { const w = s * (0.1 + random() * 0.8); pen.rect(some(random, colors), x, 0, w, H); x += w + s * (0.1 + random() * 0.5); } } },
  pinstripes: { label: "Thin lines", draw: (pen, { W, H, s, colors }) => { for (let x = 0; x < W; x += s * 0.4) pen.rect(colors[0], x, 0, s * 0.035, H); } },
  checks: { label: "Checks", draw: (pen, { W, H, s, random, colors }) => grid(W, H, s, s, (x, y, column, row) => { if ((column + row) % 2 === 0) pen.rect(random() < 0.16 ? nth(colors, 1) : colors[0], x, y, s + 0.5, s + 0.5); }) },
  gingham: { label: "Gingham", draw: (pen, { W, H, s, colors }) => {
    pen.ctx.globalAlpha = 0.45;
    for (let x = 0; x < W; x += s) pen.rect(colors[0], x, 0, s / 2, H);
    for (let y = 0; y < H; y += s) pen.rect(colors[0], 0, y, W, s / 2);
  } },
  plaid: { label: "Plaid", draw: (pen, { W, H, s, colors }) => {
    const bands: [number, number, number][] = [[0, 0.42, 0], [0.55, 0.08, 1], [0.7, 0.16, 2]];
    pen.ctx.globalAlpha = 0.5;
    for (let at = 0; at < Math.max(W, H); at += s * 1.6) for (const [from, size, color] of bands) {
      pen.rect(nth(colors, color), at + from * s * 1.6, 0, size * s * 1.6, H);
      pen.rect(nth(colors, color), 0, at + from * s * 1.6, W, size * s * 1.6);
    }
  } },
  triangles: { label: "Triangles", draw: (pen, { W, H, s, random, colors }) => grid(W, H, s, s * 0.87, (x, y) => {
    const h = s * 0.87;
    if (random() < 0.62) pen.poly(some(random, colors), [x, y + h, x + s, y + h, x + s / 2, y]);
    if (random() < 0.45) pen.poly(some(random, colors), [x + s / 2, y, x + s * 1.5, y, x + s, y + h]);
  }) },
  chevrons: { label: "Zigzag", draw: (pen, { W, H, s, colors }) => { for (let y = -s, i = 0; y < H + s; y += s * 0.7, i += 1) pen.line(nth(colors, i), s * 0.2, (ctx) => { for (let x = -s, up = 0; x < W + s; x += s / 2, up += 1) ctx.lineTo(x, y + (up % 2 ? 0 : s / 2)); }); } },
  waves: { label: "Waves", draw: (pen, { W, H, s, colors }) => { for (let y = 0, i = 0; y < H + s; y += s * 0.5, i += 1) pen.line(nth(colors, i), s * 0.12, (ctx) => wave(ctx, W, y, s * 1.6, s * 0.5)); } },
  scallops: { label: "Fish scales", draw: (pen, { W, H, s, colors }) => { for (let y = H + s, row = 0; y > -s; y -= s / 2, row += 1) for (let x = -s; x < W + s; x += s) [0.5, 0.36, 0.2].forEach((r, ring) => pen.dot(nth(colors, ring + (row % 2)), x + (row % 2 ? s / 2 : 0), y - s / 2, r * s)); } },
  arches: { label: "Rainbows", draw: (pen, { W, H, s, colors }) => grid(W, H, s, s / 2, (x, y, column, row) => [0.46, 0.32, 0.18].forEach((r, ring) => pen.line(nth(colors, ring + column + row), s * 0.09, (ctx) => ctx.arc(x + s / 2, y + s / 2, r * s, Math.PI, 0)))) },
  rings: { label: "Rings", draw: (pen, { W, H, s, random, colors }) => { for (let n = 0; n < 4; n += 1) { const [x, y] = [random() * W, random() * H]; for (let r = s * 0.4, i = 0; r < s * 4.6; r += s * 0.42, i += 1) pen.line(nth(colors, n), s * 0.09, (ctx) => ctx.arc(x, y, r, 0, TAU)); } } },
  ripple: { label: "Ripples", draw: (pen, { W, H, s, random, colors }) => { const x = W * (0.2 + random() * 0.6), y = H * (random() < 0.5 ? 0.05 : 0.95); for (let r = s * 0.5, i = 0; r < Math.hypot(W, H); r += s * 0.6, i += 1) pen.line(nth(colors, i), s * 0.16, (ctx) => ctx.arc(x, y, r, 0, TAU)); } },
  rays: { label: "Sun rays", draw: (pen, { W, H, s, random, colors }) => {
    const [x, y, far] = [W / 2, H * [0.5, 1, 0.35][Math.floor(random() * 3)], Math.hypot(W, H)];
    const count = Math.max(8, Math.round(2200 / s)) * 2;
    for (let i = 0; i < count; i += 2) pen.poly(nth(colors, 0), [x, y, x + Math.cos((i / count) * TAU) * far, y + Math.sin((i / count) * TAU) * far, x + Math.cos(((i + 1) / count) * TAU) * far, y + Math.sin(((i + 1) / count) * TAU) * far]);
  } },
  beams: { label: "Light from above", draw: (pen, { W, H, random, colors }) => {
    const [x, far] = [W * (0.3 + random() * 0.4), Math.hypot(W, H) * 1.1];
    for (let i = 0; i < 11; i += 1) {
      const [a, w] = [Math.PI * (0.12 + random() * 0.76), 0.03 + random() * 0.1];
      const light = pen.ctx.createRadialGradient(x, -H * 0.05, 0, x, -H * 0.05, far);
      light.addColorStop(0, `${nth(colors, i).slice(0, 7)}8c`);
      light.addColorStop(1, `${nth(colors, i).slice(0, 7)}00`);
      pen.fill("#000", (ctx) => { ctx.moveTo(x, -H * 0.05); ctx.lineTo(x + Math.cos(a) * far, Math.sin(a) * far); ctx.lineTo(x + Math.cos(a + w) * far, Math.sin(a + w) * far); ctx.fillStyle = light; ctx.fill(); ctx.beginPath(); });
    }
  } },
  glow: { label: "Soft lights", draw: (pen, { W, H, random, colors }) => { for (let i = 0; i < 6; i += 1) {
    const [x, y, r] = [random() * W, random() * H, Math.max(W, H) * (0.35 + random() * 0.3)];
    const light = pen.ctx.createRadialGradient(x, y, 0, x, y, r);
    light.addColorStop(0, `${nth(colors, i).slice(0, 7)}b0`);
    light.addColorStop(1, `${nth(colors, i).slice(0, 7)}00`);
    pen.ctx.fillStyle = light;
    pen.ctx.fillRect(0, 0, W, H);
  } } },
  bokeh: { label: "Sparkling lights", draw: (pen, { W, H, s, random, colors }) => { const count = Math.min(260, (W * H) / (s * s * 0.7)); for (let i = 0; i < count; i += 1) { pen.ctx.globalAlpha = 0.1 + random() * 0.42; pen.dot(some(random, colors), random() * W, random() * H, s * (0.04 + random() ** 3 * 0.6)); } } },
  confetti: { label: "Confetti", draw: (pen, { W, H, s, random, colors }) => grid(W, H, s * 0.8, s * 0.8, (x, y) => pen.at(x + random() * s * 0.7, y + random() * s * 0.7, random() * TAU, 1, () => {
    const color = some(random, colors);
    const kind = random();
    if (kind < 0.4) pen.rect(color, -s * 0.15, -s * 0.05, s * 0.3, s * 0.1);
    else if (kind < 0.65) pen.dot(color, 0, 0, s * 0.08);
    else if (kind < 0.85) pen.line(color, s * 0.05, (ctx) => { ctx.moveTo(-s * 0.2, 0); ctx.bezierCurveTo(-s * 0.1, -s * 0.2, s * 0.1, s * 0.2, s * 0.2, 0); });
    else pen.poly(color, [0, -s * 0.1, s * 0.1, s * 0.08, -s * 0.1, s * 0.08]);
  })) },
  terrazzo: { label: "Terrazzo", draw: (pen, { W, H, s, random, colors }) => grid(W, H, s * 0.75, s * 0.75, (x, y) => pen.at(x + random() * s * 0.5, y + random() * s * 0.5, random() * TAU, s * (0.1 + random() * 0.24), () => {
    const sides = 4 + Math.floor(random() * 3);
    pen.poly(some(random, colors), Array.from({ length: sides }, (_, i) => { const r = 0.6 + random() * 0.5; return [Math.cos((i / sides) * TAU) * r, Math.sin((i / sides) * TAU) * r]; }).flat());
  })) },
  stars: { label: "Stars", draw: scattered((pen, color, s, random) => pen.fill(color, (ctx) => star(ctx, s * (0.12 + random() * 0.18)))) },
  night: { label: "Night sky", draw: (pen, { W, H, s, random, colors }) => { const count = Math.min(700, (W * H) / (s * s * 0.12)); for (let i = 0; i < count; i += 1) { const [x, y] = [random() * W, random() * H]; pen.ctx.globalAlpha = 0.3 + random() * 0.7; if (random() < 0.08) pen.at(x, y, 0, 1, () => pen.fill(some(random, colors), (ctx) => star(ctx, s * (0.1 + random() * 0.14), 0.16, 4))); else pen.dot(some(random, colors), x, y, s * (0.008 + random() ** 2 * 0.03)); } } },
  crosses: { label: "Crosses", draw: scattered((pen, color, s) => pen.fill(color, (ctx) => cross(ctx, s * 0.26)), 0) },
  plus: { label: "Plus signs", draw: scattered((pen, color, s) => { pen.rect(color, -s * 0.16, -s * 0.035, s * 0.32, s * 0.07); pen.rect(color, -s * 0.035, -s * 0.16, s * 0.07, s * 0.32); }, 0) },
  hearts: { label: "Hearts", draw: scattered((pen, color, s, random) => pen.fill(color, (ctx) => heart(ctx, s * (0.12 + random() * 0.14))), 0.12) },
  flames: { label: "YBFI flames", draw: scattered((pen, color, s) => pen.fill(color, (ctx) => flame(ctx, s * 0.36)), 0.06) },
  leaves: { label: "Leaves", draw: scattered((pen, color, s) => { pen.fill(color, (ctx) => { ctx.translate(-s * 0.32, 0); leaf(ctx, s * 0.64, s * 0.22); }); }, 1) },
  branches: { label: "Branches", draw: (pen, { W, H, s, random, colors }) => grid(W, H, s * 1.5, s * 1.3, (x, y, column, row) => pen.at(x + (row % 2 ? s * 0.75 : 0), y, random() * TAU, 1, () => {
    const color = nth(colors, column + row);
    pen.line(color, s * 0.025, (ctx) => { ctx.moveTo(-s * 0.6, 0); ctx.quadraticCurveTo(0, -s * 0.15, s * 0.6, 0); });
    for (let i = 0; i < 6; i += 1) for (const side of [-1, 1]) pen.at(-s * 0.45 + i * s * 0.18, -s * 0.06, side * 0.9, 1, () => pen.fill(color, (ctx) => leaf(ctx, s * (0.3 - i * 0.025), s * 0.07)));
  })) },
  flowers: { label: "Flowers", draw: scattered((pen, color, s, random) => { const r = s * (0.16 + random() * 0.16); for (let i = 0; i < 6; i += 1) pen.at(0, 0, (i / 6) * TAU, 1, () => pen.fill(color, (ctx) => leaf(ctx, r * 1.5, r * 0.62))); pen.ctx.globalCompositeOperation = "destination-out"; pen.dot("#000", 0, 0, r * 0.26); pen.ctx.globalCompositeOperation = "source-over"; }) },
  petals: { label: "Petal tiles", draw: (pen, { W, H, s, colors }) => grid(W, H, s, s, (x, y, column, row) => { for (let i = 0; i < 4; i += 1) pen.at(x, y, (i / 4) * TAU + Math.PI / 4, 1, () => pen.fill(nth(colors, column + row), (ctx) => leaf(ctx, s * 0.68, s * 0.2))); }) },
  circles: { label: "Linked circles", draw: (pen, { W, H, s, colors }) => grid(W, H, s / 2, s / 2, (x, y) => pen.line(colors[0], s * 0.035, (ctx) => ctx.arc(x, y, s / 2, 0, TAU))) },
  moroccan: { label: "Palace tiles", draw: (pen, { W, H, s, colors }) => grid(W, H, s, s, (x, y, column, row) => pen.at(x, y, 0, 1, () => {
    pen.line(colors[0], s * 0.045, (ctx) => star(ctx, s * 0.5, 0.76, 8));
    pen.fill(nth(colors, 1 + ((column + row) % 2)), (ctx) => star(ctx, s * 0.24, 0.6, 8));
    pen.at(s / 2, s / 2, Math.PI / 4, 1, () => pen.rect(colors[0], -s * 0.1, -s * 0.1, s * 0.2, s * 0.2));
  })) },
  hexagons: { label: "Honeycomb", draw: (pen, { W, H, s, random, colors }) => grid(W, H, s * 0.87, s * 0.75, (x, y, _, row) => pen.at(x + (row % 2 ? s * 0.435 : 0), y, 0, 1, () => { const draw = (ctx: CanvasRenderingContext2D) => star(ctx, s * 0.44, 0.87, 6); if (random() < 0.22) pen.fill(some(random, colors), draw); else pen.line(colors[0], s * 0.03, draw); })) },
  diamonds: { label: "Diamonds", draw: (pen, { W, H, s, colors }) => grid(W, H, s, s * 1.5, (x, y, column, row) => { const d = (r: number, color: string) => pen.poly(color, [x, y - s * 0.75 * r, x + s * 0.5 * r, y, x, y + s * 0.75 * r, x - s * 0.5 * r, y]); d(0.96, nth(colors, column)); d(0.5, nth(colors, column + row + 1)); const [cx, cy] = [x + s / 2, y + s * 0.75]; pen.poly(nth(colors, row + 1), [cx, cy - s * 0.3, cx + s * 0.2, cy, cx, cy + s * 0.3, cx - s * 0.2, cy]); }) },
  weave: { label: "Basket weave", draw: (pen, { W, H, s, colors }) => grid(W, H, s, s, (x, y, column, row) => { const across = (column + row) % 2 === 0; for (let i = 0; i < 3; i += 1) if (across) pen.rect(nth(colors, 0), x + s * 0.06, y + s * (0.08 + i * 0.3), s * 0.88, s * 0.24); else pen.rect(nth(colors, 1), x + s * (0.08 + i * 0.3), y + s * 0.06, s * 0.24, s * 0.88); }) },
  herringbone: { label: "Herringbone", draw: (pen, { W, H, s, colors }) => { for (let x = -s, i = 0; x < W + s; x += s / 2, i += 1) for (let y = -s, j = 0; y < H + s; y += s * 0.25, j += 1) { const up = i % 2 ? 1 : -1; pen.poly(nth(colors, j), [x, y, x + s / 2 - s * 0.03, y + up * s * 0.35, x + s / 2 - s * 0.03, y + up * s * 0.35 + s * 0.17, x, y + s * 0.17]); } } },
  bricks: { label: "Building blocks", draw: (pen, { W, H, s, random, colors }) => grid(W, H, s, s * 0.45, (x, y, _, row) => pen.fill(random() < 0.75 ? colors[0] : some(random, colors), (ctx) => ctx.roundRect(x + (row % 2 ? s / 2 : 0) + s * 0.03, y + s * 0.03, s * 0.94, s * 0.39, s * 0.04))) },
  kente: { label: "Kente", draw: (pen, { W, H, s, random, colors }) => grid(W, H, s, s, (x, y, column, row) => {
    if ((column + row) % 2) { for (let i = 0; i < 5; i += 1) pen.rect(nth(colors, i + row), x, y + (i * s) / 5, s + 0.5, s / 5 + 0.5); return; }
    pen.rect(nth(colors, column), x, y, s + 0.5, s + 0.5);
    const block = nth(colors, column + 1);
    if (random() < 0.5) for (let i = 0; i < 4; i += 1) pen.rect(block, x + (i * s) / 8, y + (i * s) / 4, s - (i * s) / 4, s / 8);
    else { pen.rect(block, x + s * 0.2, y + s * 0.2, s * 0.6, s * 0.6); pen.rect(nth(colors, column + 2), x + s * 0.38, y + s * 0.38, s * 0.24, s * 0.24); }
  }) },
  ankara: { label: "Ankara", draw: (pen, { W, H, s, colors }) => grid(W, H, s * 1.4, s * 1.4, (x, y, column, row) => {
    const at = x + (row % 2 ? s * 0.7 : 0);
    [0.62, 0.5, 0.36, 0.2, 0.09].forEach((r, ring) => pen.dot(nth(colors, ring + column), at, y, r * s));
    for (let i = 0; i < 16; i += 1) pen.dot(nth(colors, column + 2), at + Math.cos((i / 16) * TAU) * s * 0.56, y + Math.sin((i / 16) * TAU) * s * 0.56, s * 0.035);
  }) },
  adire: { label: "Adire", draw: (pen, { W, H, s, random, colors }) => grid(W, H, s, s, (x, y, column, row) => {
    const kind = (column * 3 + row * 5 + 40) % 4;
    const width = s * 0.035;
    pen.ctx.setLineDash([s * 0.05, s * 0.035]);
    pen.line(colors[0], width, (ctx) => ctx.rect(x + s * 0.05, y + s * 0.05, s * 0.9, s * 0.9));
    if (kind === 0) for (let r = 0.1; r < 0.42; r += 0.1) pen.line(nth(colors, 0), width, (ctx) => ctx.arc(x + s / 2, y + s / 2, r * s, 0, TAU));
    else if (kind === 1) for (let i = 1; i < 6; i += 1) pen.line(nth(colors, 0), width, (ctx) => { ctx.moveTo(x + (i * s) / 6, y + s * 0.12); ctx.lineTo(x + s - (i * s) / 6, y + s * 0.88); });
    else if (kind === 2) for (let i = 0; i < 9; i += 1) pen.dot(nth(colors, i % 2), x + s * (0.25 + (i % 3) * 0.25), y + s * (0.25 + Math.floor(i / 3) * 0.25), s * (0.05 + random() * 0.03));
    else for (let i = 0; i < 8; i += 1) pen.at(x + s / 2, y + s / 2, (i / 8) * TAU, 1, () => pen.line(nth(colors, 0), width, (ctx) => leaf(ctx, s * 0.38, s * 0.08)));
    pen.ctx.setLineDash([]);
  }) },
  mudcloth: { label: "Mud cloth", draw: (pen, { W, H, s, random, colors }) => { for (let y = 0; y < H; y += s * 0.7) { const kind = Math.floor(random() * 5); const c = nth(colors, 0); const w = s * 0.055; for (let x = -s; x < W + s; x += s * 0.5) {
    if (kind === 0) pen.line(c, w, (ctx) => { ctx.moveTo(x, y + s * 0.15); ctx.lineTo(x + s * 0.25, y + s * 0.5); ctx.lineTo(x + s * 0.5, y + s * 0.15); });
    else if (kind === 1) pen.line(c, w, (ctx) => { ctx.moveTo(x + s * 0.1, y + s * 0.18); ctx.lineTo(x + s * 0.36, y + s * 0.46); ctx.moveTo(x + s * 0.36, y + s * 0.18); ctx.lineTo(x + s * 0.1, y + s * 0.46); });
    else if (kind === 2) pen.dot(c, x + s * 0.25, y + s * 0.32, s * 0.07);
    else if (kind === 3) { pen.rect(c, x, y + s * 0.2, s * 0.5, w); pen.rect(c, x, y + s * 0.42, s * 0.5, w); }
    else pen.poly(c, [x + s * 0.25, y + s * 0.14, x + s * 0.42, y + s * 0.32, x + s * 0.25, y + s * 0.5, x + s * 0.08, y + s * 0.32]);
  } } } },
  glass: { label: "Stained glass", draw: (pen, { W, H, s, random, colors }) => {
    const size = s * 1.3;
    const [columns, rows] = [Math.ceil(W / size) + 2, Math.ceil(H / size) + 2];
    const points = Array.from({ length: rows + 1 }, (_, row) => Array.from({ length: columns + 1 }, (_, column) => [(column - 1 + (random() - 0.5) * 0.7) * size, (row - 1 + (random() - 0.5) * 0.7) * size]));
    for (let row = 0; row < rows; row += 1) for (let column = 0; column < columns; column += 1) {
      const [a, b, c, d] = [points[row][column], points[row][column + 1], points[row + 1][column + 1], points[row + 1][column]];
      for (const piece of random() < 0.5 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) { pen.ctx.globalAlpha = 0.55 + random() * 0.45; pen.poly(some(random, colors), piece.flat()); }
      pen.ctx.globalAlpha = 1;
    }
  } },
  blobs: { label: "Pebbles", draw: (pen, { W, H, s, random, colors }) => grid(W, H, s * 1.1, s * 1.1, (x, y) => pen.at(x + random() * s * 0.4, y + random() * s * 0.4, random() * TAU, s * (0.28 + random() * 0.26), () => pen.fill(some(random, colors), (ctx) => { const [a, b, c, d] = [0, 0, 0, 0].map(() => 0.65 + random() * 0.5); ctx.moveTo(a, 0); ctx.bezierCurveTo(a, 0.6, 0.6, b, 0, b); ctx.bezierCurveTo(-0.6, b, -c, 0.6, -c, 0); ctx.bezierCurveTo(-c, -0.6, -0.6, -d, 0, -d); ctx.bezierCurveTo(0.6, -d, a, -0.6, a, 0); }))) },
  contours: { label: "Map lines", draw: (pen, { W, H, s, random, colors }) => { const shift = random() * 9; for (let y = -H * 0.2, i = 0; y < H * 1.2; y += s * 0.32, i += 1) pen.line(nth(colors, i % 5 === 0 ? 1 : 0), s * 0.028, (ctx) => { for (let x = 0; x <= W + 20; x += 20) ctx.lineTo(x, y + Math.sin(x / (s * 2.4) + shift + y / (s * 5)) * s * 0.8 + Math.sin(x / (s * 1.1) + y / (s * 1.7)) * s * 0.28); }); } },
  hills: { label: "Hills", draw: (pen, { W, H, random, colors }) => { for (let i = 0; i < 5; i += 1) { const y = H * (0.45 + i * 0.13); pen.fill(nth(colors, i), (ctx) => { wave(ctx, W, y, W * (0.6 + random() * 0.5), H * 0.11, -random() * W * 0.5); ctx.lineTo(W * 2, H * 1.2); ctx.lineTo(-W, H * 1.2); }); } } },
  paint: { label: "Paint strokes", draw: (pen, { W, H, s, random, colors }) => { pen.ctx.lineCap = "round"; const count = Math.min(240, (W * H) / (s * s * 0.8)); for (let i = 0; i < count; i += 1) { const [x, y] = [random() * W, random() * H]; const color = some(random, colors); for (let j = 0; j < 7; j += 1) { pen.ctx.globalAlpha = 0.35 + random() * 0.5; pen.line(color, s * (0.03 + random() * 0.05), (ctx) => { const dy = (j - 3) * s * 0.055; ctx.moveTo(x - s * (0.5 + random() * 0.15), y + dy); ctx.quadraticCurveTo(x, y + dy - s * 0.12, x + s * (0.45 + random() * 0.25), y + dy); }); } } } },
  speckles: { label: "Paper grain", draw: (pen, { W, H, s, random, colors }) => { const count = Math.min(5000, (W * H) / (s * s * 0.02)); for (let i = 0; i < count; i += 1) { pen.ctx.globalAlpha = 0.15 + random() * 0.5; pen.dot(some(random, colors), random() * W, random() * H, s * (0.006 + random() * 0.016)); } } },
  maze: { label: "Maze", draw: (pen, { W, H, s, random, colors }) => { pen.ctx.lineCap = "round"; grid(W, H, s * 0.5, s * 0.5, (x, y) => pen.line(colors[0], s * 0.09, (ctx) => { const h = s * 0.5; if (random() < 0.5) { ctx.moveTo(x, y); ctx.lineTo(x + h, y + h); } else { ctx.moveTo(x + h, y); ctx.lineTo(x, y + h); } })); } },
  quarters: { label: "Quarter circles", draw: (pen, { W, H, s, random, colors }) => grid(W, H, s, s, (x, y) => pen.at(x + s / 2, y + s / 2, (Math.floor(random() * 4) * Math.PI) / 2, 1, () => { pen.fill(some(random, colors), (ctx) => { ctx.moveTo(-s / 2, -s / 2); ctx.arc(-s / 2, -s / 2, s, 0, Math.PI / 2); ctx.closePath(); }); if (random() < 0.4) pen.fill(some(random, colors), (ctx) => { ctx.moveTo(-s / 2, -s / 2); ctx.arc(-s / 2, -s / 2, s / 2, 0, Math.PI / 2); ctx.closePath(); }); })) },
  fans: { label: "Deco fans", draw: (pen, { W, H, s, colors }) => grid(W, H, s, s * 0.5, (x, y, _, row) => { const [cx, cy] = [x + (row % 2 ? s / 2 : 0), y + s / 2]; for (let i = 0; i <= 8; i += 1) pen.line(colors[0], s * 0.018, (ctx) => { ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(Math.PI + (i / 8) * Math.PI) * s * 0.48, cy + Math.sin(Math.PI + (i / 8) * Math.PI) * s * 0.48); }); pen.line(nth(colors, 1), s * 0.03, (ctx) => ctx.arc(cx, cy, s * 0.48, Math.PI, 0)); }) },
  music: { label: "Music notes", draw: scattered((pen, color, s) => { pen.at(-s * 0.1, s * 0.14, -0.35, 1, () => pen.fill(color, (ctx) => ctx.ellipse(0, 0, s * 0.1, s * 0.075, 0, 0, TAU))); pen.rect(color, -s * 0.03, -s * 0.24, s * 0.03, s * 0.36); pen.line(color, s * 0.05, (ctx) => { ctx.moveTo(-s * 0.02, -s * 0.22); ctx.quadraticCurveTo(s * 0.16, -s * 0.16, s * 0.12, s * 0.02); }); }, 0.12) },
  snow: { label: "Snowflakes", draw: scattered((pen, color, s, random) => { const r = s * (0.12 + random() * 0.2); for (let i = 0; i < 6; i += 1) pen.at(0, 0, (i / 6) * TAU, 1, () => pen.line(color, r * 0.11, (ctx) => { ctx.moveTo(0, 0); ctx.lineTo(r, 0); ctx.moveTo(r * 0.55, 0); ctx.lineTo(r * 0.8, r * 0.24); ctx.moveTo(r * 0.55, 0); ctx.lineTo(r * 0.8, -r * 0.24); })); }) },
} satisfies Record<string, { label: string; draw: Draw }>;

export type PatternKey = keyof typeof DRAWINGS;
export const PATTERNS = Object.keys(DRAWINGS) as PatternKey[];
export const patternLabel = (key: PatternKey) => DRAWINGS[key].label;

/** Fills W by H with the base colour, or nothing when it is empty, and draws the pattern over it, turned around the middle. */
export function drawPattern(ctx: CanvasRenderingContext2D, W: number, H: number, paint: { pattern: PatternKey; base: string; colors: string[]; size: number; angle: number; seed: number }) {
  if (paint.base) {
    ctx.fillStyle = paint.base;
    ctx.fillRect(0, 0, W, H);
  }
  const turn = (paint.angle * Math.PI) / 180;
  const [w, h] = [Math.abs(Math.cos(turn)) * W + Math.abs(Math.sin(turn)) * H, Math.abs(Math.sin(turn)) * W + Math.abs(Math.cos(turn)) * H];
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(turn);
  ctx.translate(-w / 2, -h / 2);
  // A tiny repeat on a large page would mean a million shapes.
  const s = Math.max(paint.size, Math.sqrt((w * h) / 9000));
  const pattern: { draw: Draw } = DRAWINGS[paint.pattern] ?? DRAWINGS.dots;
  pattern.draw(new Pen(ctx), { W: w, H: h, s, random: seededRandom(`${paint.pattern}${paint.seed}`), colors: paint.colors.length ? paint.colors : ["#ffffff"] });
  ctx.restore();
}
