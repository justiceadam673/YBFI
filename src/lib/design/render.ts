import { METALS, mainColour, mix, rgb } from "./colours";
import { cross, drawPattern, heart, leaf, star } from "./patterns";
import { SHAPES } from "./shapes";
import { canvasRuler, fontString, layoutText, letters, type Ruler } from "./text";
import { formatOf, type Design, type DesignElement, type DrawingElement, type Paint, type PhotoElement, type ShapeElement, type Stroke, type TextElement } from "./types";

export type Pictures = Map<string, HTMLImageElement | HTMLCanvasElement>;
type Ctx = CanvasRenderingContext2D;

let sharedRuler: Ruler | null = null;
export const ruler = () => (sharedRuler ??= canvasRuler());
/** Forgets every width, for when a typeface arrives late. */
export const resetRuler = () => { sharedRuler = null; };

export const newCanvas = (width: number, height: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
};

/** Patterns and edited photos take time to draw, so the last ones are kept. */
class Shelf {
  private items = new Map<string, HTMLCanvasElement>();
  private pixels = 0;
  constructor(private readonly most: number) {}
  get(key: string, make: () => HTMLCanvasElement) {
    let item = this.items.get(key);
    if (item) this.items.delete(key);
    else {
      item = make();
      this.pixels += item.width * item.height;
    }
    this.items.set(key, item);
    for (const [old, canvas] of this.items) {
      if (this.pixels <= this.most || old === key) break;
      this.items.delete(old);
      this.pixels -= canvas.width * canvas.height;
    }
    return item;
  }
}
const patternShelf = new Shelf(24_000_000);
const photoShelf = new Shelf(24_000_000);

const shapePaths = new Map<string, Path2D>();
const pathOf = (d: string) => {
  let path = shapePaths.get(d);
  if (!path) shapePaths.set(d, (path = new Path2D(d)));
  return path;
};

/** A canvas style for a w by h box whose middle is at (0, 0). */
function styleOf(ctx: Ctx, paint: Paint, w: number, h: number, scale: number): string | CanvasGradient | CanvasPattern {
  if (paint.type === "solid") return paint.color;
  if (paint.type === "pattern") {
    // Drawn as sharp as it will be seen, but never larger than a phone can hold.
    const sharp = Math.min(scale, Math.sqrt(9_000_000 / Math.max(1, w * h)));
    const canvas = patternShelf.get(`${JSON.stringify(paint)}|${Math.round(w)}|${Math.round(h)}|${sharp.toFixed(3)}`, () => {
      const made = newCanvas(w * sharp, h * sharp);
      const pen = made.getContext("2d")!;
      pen.scale(made.width / w, made.height / h);
      drawPattern(pen, w, h, paint);
      return made;
    });
    const style = ctx.createPattern(canvas, "no-repeat")!;
    style.setTransform(new DOMMatrix([w / canvas.width, 0, 0, h / canvas.height, -w / 2, -h / 2]));
    return style;
  }
  const angle = paint.type === "foil" ? 28 : paint.angle;
  const turn = (angle * Math.PI) / 180;
  const reach = (Math.abs(Math.cos(turn)) * w + Math.abs(Math.sin(turn)) * h) / 2;
  const [x, y] = [Math.cos(turn) * reach, Math.sin(turn) * reach];
  const round = paint.type === "gradient" && paint.round;
  const gradient = round ? ctx.createRadialGradient(0, 0, 0, 0, 0, Math.hypot(w, h) / 2) : ctx.createLinearGradient(-x, -y, x, y);
  const stops = paint.type === "foil" ? METALS[paint.metal].stops : paint.colors;
  stops.forEach((color, index) => gradient.addColorStop(stops.length > 1 ? index / (stops.length - 1) : 0, color));
  return gradient;
}

/** The outline of a shape element or a photo's cut-out, around (0, 0). */
function traceShape(shape: string, w: number, h: number, radius = 0) {
  const path = new Path2D();
  if (shape === "rect") path.roundRect(-w / 2, -h / 2, w, h, Math.min(radius, w / 2, h / 2));
  else if (shape === "circle") path.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
  // An arch keeps a round top however tall it is.
  else if (shape === "arch") {
    const r = Math.min(w / 2, h);
    path.moveTo(-w / 2, h / 2);
    path.lineTo(-w / 2, -h / 2 + r);
    path.ellipse(0, -h / 2 + r, w / 2, r, 0, Math.PI, 0);
    path.lineTo(w / 2, h / 2);
    path.closePath();
  } else if (shape === "pill") path.roundRect(-w / 2, -h / 2, w, h, Math.min(w, h) / 2);
  else path.addPath(pathOf((SHAPES[shape] ?? SHAPES.rect).d), new DOMMatrix([w / 100, 0, 0, h / 100, -w / 2, -h / 2]));
  return path;
}

function elementPath(element: ShapeElement | PhotoElement) {
  const { w, h } = element;
  if (element.kind === "photo" || !element.path) return traceShape(element.shape, w, h, element.radius);
  const path = new Path2D();
  path.addPath(pathOf(element.path.d), new DOMMatrix([w / element.path.box, 0, 0, h / element.path.box, -w / 2, -h / 2]));
  return path;
}

function drawShape(ctx: Ctx, element: ShapeElement, scale: number) {
  const { w, h } = element;
  const path = elementPath(element);
  if (element.fill) {
    ctx.fillStyle = styleOf(ctx, element.fill, w, h, scale);
    ctx.fill(path);
  }
  if (element.stroke?.width) {
    const { width, dash, color } = element.stroke;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    ctx.lineCap = element.path || dash === "dots" ? "round" : "butt";
    ctx.setLineDash(dash === "dots" ? [0.01, width * 2.2] : dash === "dashes" ? [width * 3, width * 2.2] : []);
    ctx.stroke(path);
    ctx.setLineDash([]);
  }
}

const FILTERS: Record<PhotoElement["filter"], (r: number, g: number, b: number, duo: number[][]) => [number, number, number]> = {
  none: (r, g, b) => [r, g, b],
  mono: (r, g, b) => { const v = 0.3 * r + 0.59 * g + 0.11 * b; return [v, v, v]; },
  sepia: (r, g, b) => { const v = 0.3 * r + 0.59 * g + 0.11 * b; return [v * 1.07 + 12, v * 0.94 + 4, v * 0.74]; },
  warm: (r, g, b) => [r * 1.08 + 6, g * 1.01, b * 0.86],
  cool: (r, g, b) => [r * 0.88, g, b * 1.1 + 6],
  faded: (r, g, b) => { const v = (r + g + b) / 3; return [(r * 0.7 + v * 0.3) * 0.82 + 44, (g * 0.7 + v * 0.3) * 0.82 + 42, (b * 0.7 + v * 0.3) * 0.82 + 46]; },
  vivid: (r, g, b) => { const v = 0.3 * r + 0.59 * g + 0.11 * b; const up = (c: number) => (v + (c - v) * 1.45 - 128) * 1.12 + 130; return [up(r), up(g), up(b)]; },
  duo: (r, g, b, [dark, light]) => { const v = Math.min(1, Math.max(0, ((0.3 * r + 0.59 * g + 0.11 * b) / 255 - 0.5) * 1.25 + 0.5)); return [0, 1, 2].map((i) => dark[i] + (light[i] - dark[i]) * v) as [number, number, number]; },
};

/** The photo with its filter and adjustments. Done by hand, because Safari's canvas has no filters. */
function editedPhoto(element: PhotoElement, picture: HTMLImageElement | HTMLCanvasElement) {
  const { filter, brightness, contrast, colour, warmth } = element;
  if (filter === "none" && !brightness && !contrast && !colour && !warmth) return picture;
  const [width, height] = sizeOf(picture);
  return photoShelf.get([element.asset, filter, brightness, contrast, colour, warmth, filter === "duo" ? element.duo : ""].join("|"), () => {
    const shrink = Math.min(1, 1800 / Math.max(width, height));
    const canvas = newCanvas(width * shrink, height * shrink);
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const { data } = image;
    const change = FILTERS[filter];
    const duo = (element.duo ?? ["#0a0d24", "#ffffff"]).map(rgb);
    const [light, steep, rich, heat] = [brightness * 1.1, 1 + contrast / 100, 1 + colour / 100, warmth * 0.45];
    for (let i = 0; i < data.length; i += 4) {
      let [r, g, b] = change(data[i], data[i + 1], data[i + 2], duo);
      const grey = 0.3 * r + 0.59 * g + 0.11 * b;
      r = (grey + (r - grey) * rich - 128) * steep + 128 + light + heat;
      g = (grey + (g - grey) * rich - 128) * steep + 128 + light;
      b = (grey + (b - grey) * rich - 128) * steep + 128 + light - heat;
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
  });
}

export const sizeOf = (picture: HTMLImageElement | HTMLCanvasElement): [number, number] =>
  picture instanceof HTMLImageElement ? [picture.naturalWidth, picture.naturalHeight] : [picture.width, picture.height];

function drawPhoto(ctx: Ctx, element: PhotoElement, pictures: Pictures, scale: number) {
  const { w, h } = element;
  const path = elementPath(element);
  const picture = element.asset ? pictures.get(element.asset) : undefined;
  const source = picture && editedPhoto(element, picture);
  const plain = element.shape === "rect" && !element.radius;
  if (element.shadow && !(plain && source)) {
    // A cut-out photo can't cast a shadow itself, so a solid shape behind it does.
    ctx.fillStyle = "#808080";
    ctx.fill(path);
    noShadow(ctx);
  }
  if (!source) {
    ctx.fillStyle = styleOf(ctx, element.empty ?? { type: "solid", color: "#c9ced8" }, w, h, scale);
    ctx.fill(path);
  } else {
    const [pw, ph] = sizeOf(source);
    const cover = Math.max(w / pw, h / ph) * element.zoom;
    const [sw, sh] = [w / cover, h / cover];
    ctx.save();
    if (!plain) ctx.clip(path);
    if (element.flip) ctx.scale(-1, 1);
    ctx.imageSmoothingQuality = "high";
    // Only the part in view is drawn, so a photo with a see-through background casts its own shadow.
    ctx.drawImage(source, (pw - sw) * element.focusX, (ph - sh) * element.focusY, sw, sh, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
  noShadow(ctx);
  if (element.border?.width) {
    ctx.strokeStyle = element.border.color;
    ctx.lineWidth = element.border.width;
    ctx.lineJoin = "round";
    ctx.stroke(path);
  }
}

const noShadow = (ctx: Ctx) => { ctx.shadowColor = "transparent"; };

const bendOf = (curve = 0) => (curve / 100) * Math.PI * 1.5;
/** How far the ends of a bent line hang below its middle; less than nothing for a smile. */
const sag = (curve: number | undefined, width: number) => {
  const bend = bendOf(curve);
  return bend ? (Math.max(width, 1) / bend) * (1 - Math.cos(Math.min(Math.abs(bend) / 2, Math.PI))) : 0;
};

function drawTextElement(ctx: Ctx, element: TextElement, scale: number) {
  if (!element.text.trim()) return;
  const layout = layoutText(element, element.w, element.h, ruler());
  const { size, lines } = layout;
  const line = size * element.leading;
  const capital = (ruler().capital(element.font, element.weight) / 100) * size;
  const top = (element.valign === "top" ? -element.h / 2 : element.valign === "bottom" ? element.h / 2 - layout.height : -layout.height / 2) - sag(element.curve, layout.width) / 2;
  const startOf = (width: number) => (element.align === "left" ? -element.w / 2 : element.align === "right" ? element.w / 2 - width : -width / 2);
  ctx.font = fontString(element.font, element.weight, size);
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.lineJoin = "round";

  if (element.label) {
    const [padX, padY] = [size * 0.5, size * 0.28];
    ctx.fillStyle = element.label.color;
    ctx.beginPath();
    ctx.roundRect(startOf(layout.width) - padX, top + line / 2 - capital / 2 - padY - size * 0.06, layout.width + padX * 2, layout.height - line + capital + padY * 2 + size * 0.12, (element.label.round / 100) * (line / 2 + padY));
    ctx.fill();
    noShadow(ctx);
  }

  // Each run is a piece of text with its place and turn: a whole line, or one letter when they are spaced or bent.
  const runs: { text: string; x: number; y: number; turn: number }[] = [];
  const bend = bendOf(element.curve);
  lines.forEach(({ text, width }, index) => {
    const y = top + index * line + (line + capital) / 2;
    const start = startOf(width);
    if (!element.spacing && !bend) return void runs.push({ text, x: start, y, turn: 0 });
    let before = "";
    // The bend covers the element's width, so a short line in the same element bends less.
    const radius = bend ? Math.max(layout.width, 1) / bend : 0;
    letters(text).forEach((letter, place) => {
      const x = start + (ruler().width(before + letter, element.font, element.weight) - ruler().width(letter, element.font, element.weight)) / 100 * size + place * element.spacing * size;
      before += letter;
      if (!bend) return void runs.push({ text: letter, x, y, turn: 0 });
      const half = ctx.measureText(letter).width / 2;
      const turn = (x + half - (start + width / 2)) / radius;
      // The middle of the line stays where it is, and the rest follows a circle through it.
      const reach = radius - index * line;
      const [cx, cy] = [start + width / 2 + Math.sin(turn) * reach, top + (line + capital) / 2 + radius - Math.cos(turn) * reach];
      runs.push({ text: letter, x: cx - Math.cos(turn) * half, y: cy - Math.sin(turn) * half, turn });
    });
  });
  const each = (draw: (text: string) => void, dx = 0, dy = 0, on = ctx) => {
    for (const run of runs) {
      on.save();
      on.translate(run.x + dx, run.y + dy);
      if (run.turn) on.rotate(run.turn);
      draw(run.text);
      on.restore();
    }
  };
  const write = (style: Paint | string, dx = 0, dy = 0) => {
    if (typeof style === "string" || style.type === "solid") {
      ctx.fillStyle = typeof style === "string" ? style : style.color;
      return each((text) => ctx.fillText(text, 0, 0), dx, dy);
    }
    // A gradient runs over the whole text, so it must not move along with each letter.
    const [w, h] = [Math.max(layout.width, 1), Math.max(layout.height, 1)];
    const [mx, my] = [startOf(layout.width) + layout.width / 2, top + layout.height / 2];
    for (const run of runs) {
      ctx.save();
      ctx.translate(run.x, run.y);
      if (run.turn) ctx.rotate(run.turn);
      ctx.translate(mx - run.x, my - run.y);
      ctx.fillStyle = styleOf(ctx, style, w * 1.1, h * 1.1, scale);
      ctx.fillText(run.text, run.x - mx, run.y - my);
      ctx.restore();
    }
  };

  if (element.lift?.depth) {
    const depth = (element.lift.depth / 100) * size * 0.4;
    const steps = Math.min(40, Math.max(2, Math.ceil(depth * scale)));
    for (let step = steps; step >= 1; step -= 1) {
      write(element.lift.color, (depth * step) / steps, (depth * step) / steps);
      noShadow(ctx);
    }
  }
  if (element.outline?.width && element.outline.hollow) {
    // Letters are often built from parts that overlap, so the inside is wiped to leave only the outer line.
    const [w, h, sharp] = [layout.width + size, layout.height + size * 1.5, Math.min(scale, 3)];
    const sheet = newCanvas(w * sharp, h * sharp);
    const pen = sheet.getContext("2d")!;
    const [left, up] = [startOf(layout.width) - size / 2, top - size * 0.75];
    pen.scale(sharp, sharp);
    pen.translate(-left, -up);
    pen.font = ctx.font;
    pen.lineJoin = "round";
    pen.lineWidth = (element.outline.width / 100) * size * 0.4;
    pen.strokeStyle = pen.fillStyle = element.outline.color;
    each((text) => pen.strokeText(text, 0, 0), 0, 0, pen);
    pen.globalCompositeOperation = "destination-out";
    pen.fillStyle = "#000000";
    each((text) => pen.fillText(text, 0, 0), 0, 0, pen);
    ctx.drawImage(sheet, left, up, w, h);
    return;
  }
  if (element.outline?.width) {
    ctx.strokeStyle = element.outline.color;
    ctx.lineWidth = (element.outline.width / 100) * size * 0.4;
    each((text) => ctx.strokeText(text, 0, 0));
    noShadow(ctx);
  }
  write(element.paint);
}

const FIGURES: Partial<Record<Stroke["brush"], (ctx: Ctx, r: number) => void>> = {
  stars: (ctx, r) => star(ctx, r),
  hearts: (ctx, r) => heart(ctx, r * 0.8),
  crosses: (ctx, r) => cross(ctx, r),
  flames: (ctx, r) => { ctx.moveTo(0, -r); ctx.bezierCurveTo(r * 0.33, -r * 0.69, r * 0.59, -r * 0.34, r * 0.59, 0); ctx.bezierCurveTo(r * 0.59, r * 0.34, r * 0.33, r * 0.69, 0, r); ctx.bezierCurveTo(-r * 0.33, r * 0.69, -r * 0.59, r * 0.34, -r * 0.59, 0); ctx.bezierCurveTo(-r * 0.59, -r * 0.34, -r * 0.33, -r * 0.69, 0, -r); },
  petals: (ctx, r) => { for (let i = 0; i < 5; i += 1) { ctx.save(); ctx.rotate((i / 5) * Math.PI * 2); leaf(ctx, r, r * 0.5); ctx.restore(); } },
};

/** One hand-drawn line, without its repeats. */
function drawLine(ctx: Ctx, { brush, color, width, points }: Stroke) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const follow = () => {
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    if (points.length < 4) ctx.lineTo(points[0] + 0.01, points[1]);
    // Curves through the middles of the segments make a shaky line smooth.
    for (let i = 2; i < points.length - 2; i += 2) ctx.quadraticCurveTo(points[i], points[i + 1], (points[i] + points[i + 2]) / 2, (points[i + 1] + points[i + 3]) / 2);
    if (points.length >= 4) ctx.lineTo(points.at(-2)!, points.at(-1)!);
  };
  /** Visits points at even distances along the line. */
  const along = (gap: number, visit: (x: number, y: number, turn: number, index: number) => void) => {
    let left = 0;
    let index = 0;
    if (points.length < 4) visit(points[0], points[1], 0, 0);
    for (let i = 0; i + 3 < points.length; i += 2) {
      const [x, y, dx, dy] = [points[i], points[i + 1], points[i + 2] - points[i], points[i + 3] - points[i + 1]];
      const length = Math.hypot(dx, dy);
      while (left <= length && length > 0) {
        visit(x + (dx * left) / length, y + (dy * left) / length, Math.atan2(dy, dx), index++);
        left += gap;
      }
      left -= length;
    }
  };
  const figure = FIGURES[brush];
  if (figure) {
    along(width * 1.5, (x, y, turn) => {
      ctx.save();
      ctx.translate(x, y);
      if (brush === "petals") ctx.rotate(turn);
      ctx.beginPath();
      figure(ctx, width * 0.6);
      ctx.fill();
      ctx.restore();
    });
  } else if (brush === "leaves") {
    ctx.lineWidth = width * 0.1;
    follow();
    ctx.stroke();
    along(width * 0.6, (x, y, turn, index) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(turn + (index % 2 ? 0.8 : -0.8));
      ctx.beginPath();
      leaf(ctx, width, width * 0.32);
      ctx.fill();
      ctx.restore();
    });
  } else if (brush === "brush") {
    // Thinner where the hand moved fast, like a real brush.
    let thick = width * 0.4;
    for (let i = 0; i + 3 < points.length; i += 2) {
      const length = Math.hypot(points[i + 2] - points[i], points[i + 3] - points[i + 1]);
      const goal = width * Math.max(0.18, 1 - length / (width * 3.2)) * Math.min(1, (points.length - i) / 14 + 0.12);
      thick += (goal - thick) * 0.3;
      ctx.lineWidth = thick;
      ctx.beginPath();
      ctx.moveTo(points[i], points[i + 1]);
      ctx.lineTo(points[i + 2], points[i + 3]);
      ctx.stroke();
    }
  } else {
    const passes = brush === "neon" ? [[2.6, 0.14], [1.7, 0.25], [1, 0.95], [0.36, 1]] : brush === "marker" ? [[1.5, 0.5]] : [[1, 1]];
    if (brush === "marker") ctx.lineCap = "butt";
    if (brush === "dots") ctx.setLineDash([0.01, width * 1.9]);
    if (brush === "dashes") ctx.setLineDash([width * 2.4, width * 2]);
    const solid = ctx.globalAlpha;
    follow();
    passes.forEach(([wide, alpha], index) => {
      ctx.globalAlpha = solid * alpha;
      ctx.lineWidth = width * wide;
      if (brush === "neon" && index === 3) ctx.strokeStyle = mix(color.slice(0, 7), "#ffffff", 0.75);
      ctx.stroke();
    });
    ctx.globalAlpha = solid;
    ctx.setLineDash([]);
  }
}

/** A stroke with its petals and mirror images around the middle, and its repeats over the page. */
export function drawStroke(ctx: Ctx, stroke: Stroke, W: number, H: number) {
  if (stroke.points.length < 2) return;
  const [tile, petals] = [stroke.tile, Math.max(1, stroke.petals)];
  const copies = (draw: () => void) => {
    for (let petal = 0; petal < petals; petal += 1)
      for (const mirrored of stroke.mirror ? [false, true] : [false]) {
        ctx.save();
        if (petals > 1 || mirrored) {
          ctx.translate(W / 2, H / 2);
          ctx.rotate((petal / petals) * Math.PI * 2);
          if (mirrored) ctx.scale(-1, 1);
          ctx.translate(-W / 2, -H / 2);
        }
        draw();
        ctx.restore();
      }
  };
  if (!tile) return copies(() => drawLine(ctx, stroke));
  const [columns, rows] = [Math.ceil(W / tile) + 1, Math.ceil(H / tile) + 1];
  copies(() => {
    for (let row = -rows; row <= rows; row += 1)
      for (let column = -columns; column <= columns; column += 1) {
        const [dx, dy] = [column * tile, row * tile];
        const [x, y] = [stroke.points[0] + dx, stroke.points[1] + dy];
        if (x < -tile * 2 || y < -tile * 2 || x > W + tile * 2 || y > H + tile * 2) continue;
        ctx.save();
        ctx.translate(dx, dy);
        drawLine(ctx, stroke);
        ctx.restore();
      }
  });
}

function drawDrawing(ctx: Ctx, element: DrawingElement) {
  const [W, H] = element.box;
  ctx.scale(element.w / W, element.h / H);
  ctx.translate(-W / 2, -H / 2);
  for (const stroke of element.strokes) drawStroke(ctx, stroke, W, H);
}

export function drawElement(ctx: Ctx, element: DesignElement, pictures: Pictures, scale: number) {
  if (element.hidden || element.opacity <= 0) return;
  ctx.save();
  ctx.globalAlpha = element.opacity;
  ctx.translate(element.x, element.y);
  ctx.rotate((element.angle * Math.PI) / 180);
  if (element.shadow) {
    // The canvas doesn't scale shadows along with the rest.
    ctx.shadowColor = element.shadow.color;
    ctx.shadowBlur = element.shadow.blur * scale;
    ctx.shadowOffsetX = element.shadow.x * scale;
    ctx.shadowOffsetY = element.shadow.y * scale;
  }
  if (element.kind === "shape") drawShape(ctx, element, scale);
  else if (element.kind === "photo") drawPhoto(ctx, element, pictures, scale);
  else if (element.kind === "text") drawTextElement(ctx, element, scale);
  else drawDrawing(ctx, element);
  ctx.restore();
}

export function drawBackground(ctx: Ctx, paint: Paint, W: number, H: number, scale: number) {
  ctx.save();
  ctx.fillStyle = mainColour(paint);
  ctx.fillRect(0, 0, W, H);
  ctx.translate(W / 2, H / 2);
  ctx.fillStyle = styleOf(ctx, paint, W, H, scale);
  ctx.fillRect(-W / 2, -H / 2, W, H);
  ctx.restore();
}

/** Draws the design `width` pixels wide. Its typefaces and pictures must have arrived. */
export function drawDesign(canvas: HTMLCanvasElement, design: Design, pictures: Pictures, width: number) {
  const { width: W, height: H } = formatOf(design.format);
  const scale = width / W;
  // Assigning a size also clears the canvas.
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(scale, scale);
  drawBackground(ctx, design.background, W, H, scale);
  for (const element of design.elements) drawElement(ctx, element, pictures, scale);
}

export const fontsIn = (design: Design) => design.elements.flatMap((element) => (element.kind === "text" ? [{ font: element.font, weight: element.weight }] : []));

/** The rectangle the words really take up inside a text element, from its middle. */
export function textBox(element: TextElement) {
  const { width, height, size } = layoutText(element, element.w, element.h, ruler());
  const x = element.align === "left" ? -element.w / 2 : element.align === "right" ? element.w / 2 - width : -width / 2;
  const y = element.valign === "top" ? -element.h / 2 : element.valign === "bottom" ? element.h / 2 - height : -height / 2;
  const drop = Math.abs(sag(element.curve, width));
  return { x, y: y - drop / 2, w: width, h: height + drop, size };
}

let probe: Ctx | null = null;
/** Whether a point on the page touches the element. `near` widens thin lines for fingers. */
export function touches(element: DesignElement, x: number, y: number, near: number) {
  if (element.hidden || element.locked) return false;
  const turn = (-element.angle * Math.PI) / 180;
  const [dx, dy] = [x - element.x, y - element.y];
  const [px, py] = [dx * Math.cos(turn) - dy * Math.sin(turn), dx * Math.sin(turn) + dy * Math.cos(turn)];
  if (element.kind === "text") {
    if (!element.text.trim()) return false;
    const box = textBox(element);
    return px > box.x - near && px < box.x + box.w + near && py > box.y - near && py < box.y + box.h + near;
  }
  if (Math.abs(px) > element.w / 2 + near || Math.abs(py) > element.h / 2 + near) return false;
  probe ??= newCanvas(1, 1).getContext("2d")!;
  if (element.kind === "drawing") {
    const [sx, sy] = [element.w / element.box[0], element.h / element.box[1]];
    return element.strokes.some((stroke) => {
      for (let i = 0; i < stroke.points.length; i += 2) if (Math.hypot((stroke.points[i] - element.box[0] / 2) * sx - px, (stroke.points[i + 1] - element.box[1] / 2) * sy - py) < stroke.width + near * 2) return true;
      return false;
    });
  }
  const path = elementPath(element);
  if (element.kind === "shape" && !element.fill) {
    probe.lineWidth = (element.stroke?.width ?? 0) + near * 2;
    return probe.isPointInStroke(path, px, py) || (Boolean(element.path) && Math.min(element.w, element.h) < near * 12);
  }
  if (probe.isPointInPath(path, px, py)) return true;
  probe.lineWidth = near;
  return Math.min(element.w, element.h) < near * 6 || probe.isPointInStroke(path, px, py);
}
