import { flamePath } from "@/lib/flame";

/** Draws the ministry's graphics on a canvas. Everything happens in the browser, so nothing is uploaded or stored. */
export const FORMATS = [
  { key: "square", label: "Square post", width: 1080, height: 1080 },
  { key: "portrait", label: "Flyer", width: 1080, height: 1350 },
  { key: "story", label: "Status or story", width: 1080, height: 1920 },
  { key: "wide", label: "YouTube cover", width: 1280, height: 720 },
] as const;

export const LAYOUTS = [
  { key: "flame", label: "Flame" },
  { key: "photo", label: "Big photo" },
  { key: "words", label: "Words only" },
] as const;

export const PALETTES = [
  { key: "blue", label: "Blue", background: "#1024d5", text: "#ffffff", accent: "#fab300" },
  { key: "gold", label: "Gold", background: "#fab300", text: "#0d102b", accent: "#1024d5" },
  { key: "sky", label: "Sky", background: "#bcd9fb", text: "#0d102b", accent: "#1024d5" },
  { key: "night", label: "Night", background: "#0a0d24", text: "#ffffff", accent: "#fab300" },
] as const;

export type FormatKey = (typeof FORMATS)[number]["key"];
export type LayoutKey = (typeof LAYOUTS)[number]["key"];
export type PaletteKey = (typeof PALETTES)[number]["key"];

export interface Design {
  format: FormatKey;
  layout: LayoutKey;
  palette: PaletteKey;
  kicker: string;
  headline: string;
  detail: string;
  footer: string;
  /** Which part of the photo stays in view, from 0 (top or left) to 1 (bottom or right). */
  focus: number;
}

/** Line height of the main words, as a share of their size. */
const LEADING = 1.04;

type Box = { x: number; y: number; w: number; h: number };

export function wrap(text: string, width: number, measure: (text: string) => number) {
  return text.split("\n").flatMap((paragraph) => {
    const lines: string[] = [];
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const longer = line ? `${line} ${word}` : word;
      if (line && measure(longer) > width) {
        lines.push(line);
        line = word;
      } else line = longer;
    }
    return [...lines, line];
  });
}

const setFont = (ctx: CanvasRenderingContext2D, family: string, weight: number, size: number, wide = false) => {
  // Browsers without fontStretch draw the normal width, and the text is still measured correctly.
  if ("fontStretch" in ctx) ctx.fontStretch = wide ? "expanded" : "normal";
  if ("letterSpacing" in ctx) ctx.letterSpacing = wide ? `${(-size * 0.035).toFixed(1)}px` : "0px";
  ctx.font = `${weight} ${size}px ${family}`;
};

function coverImage(ctx: CanvasRenderingContext2D, image: HTMLImageElement, box: Box, focus: number) {
  const scale = Math.max(box.w / image.naturalWidth, box.h / image.naturalHeight);
  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;
  ctx.drawImage(image, box.x - (w - box.w) * focus, box.y - (h - box.h) * focus, w, h);
}

/** Kicker, headline and detail, as large as the box allows, resting on its bottom edge. */
function drawText(ctx: CanvasRenderingContext2D, design: Design, box: Box, colours: { text: string; accent: string }, family: string, unit: number) {
  const kickerSize = unit * 0.042;
  const detailSize = unit * 0.04;
  const measure = (text: string) => ctx.measureText(text).width;

  setFont(ctx, family, 700, kickerSize);
  const kicker = design.kicker.trim() ? wrap(design.kicker.trim(), box.w, measure) : [];
  setFont(ctx, family, 500, detailSize);
  const detail = design.detail.trim() ? wrap(design.detail.trim(), box.w, measure) : [];
  const kickerHeight = kicker.length ? kicker.length * kickerSize * 1.2 + unit * 0.025 : 0;
  const detailHeight = detail.length ? detail.length * detailSize * 1.35 + unit * 0.035 : 0;

  const room = Math.max(box.h - kickerHeight - detailHeight, unit * 0.1);
  let size = unit * 0.2;
  let lines: string[] = [];
  for (; size > unit * 0.03; size *= 0.96) {
    setFont(ctx, family, 800, size, true);
    lines = wrap(design.headline.trim(), box.w, measure);
    if (lines.length * size * LEADING <= room && lines.every((line) => measure(line) <= box.w)) break;
  }

  ctx.textBaseline = "alphabetic";
  let y = box.y + box.h - detailHeight - lines.length * size * LEADING - kickerHeight;
  ctx.fillStyle = colours.accent;
  setFont(ctx, family, 700, kickerSize);
  for (const line of kicker) ctx.fillText(line, box.x, (y += kickerSize * 1.2) - kickerSize * 0.25);
  if (kicker.length) y += unit * 0.025;
  ctx.fillStyle = colours.text;
  setFont(ctx, family, 800, size, true);
  for (const line of lines) ctx.fillText(line, box.x, (y += size * LEADING) - size * 0.2);
  setFont(ctx, family, 500, detailSize);
  if (detail.length) y += unit * 0.035;
  for (const line of detail) ctx.fillText(line, box.x, (y += detailSize * 1.35) - detailSize * 0.35);
}

export function drawDesign(canvas: HTMLCanvasElement, design: Design, media: { logo: HTMLImageElement | null; photo: HTMLImageElement | null; family: string }) {
  const format = FORMATS.find((item) => item.key === design.format)!;
  const colours = PALETTES.find((item) => item.key === design.palette)!;
  const { width: W, height: H } = format;
  const wide = W > H;
  const unit = wide ? H * 1.15 : W;
  const margin = Math.round(unit * 0.065);
  // Assigning a size also clears the canvas.
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = colours.background;
  ctx.fillRect(0, 0, W, H);

  const footerHeight = design.footer.trim() ? unit * 0.075 : 0;
  const logoSize = unit * 0.115;
  let text: Box = { x: margin, y: margin * 2 + logoSize, w: W - margin * 2, h: H - margin * 3 - logoSize - footerHeight };

  if (design.layout === "flame") {
    const flame = wide ? { x: W * 0.8, y: H * 0.5, height: H * 1.12 } : { x: W * 0.68, y: H * 0.23, height: H * 0.56 };
    const scale = flame.height / 170;
    const shape = new Path2D(flamePath(flame.x, flame.y, scale));
    ctx.fillStyle = colours.accent;
    ctx.fill(shape);
    if (media.photo) {
      ctx.save();
      ctx.clip(shape);
      coverImage(ctx, media.photo, { x: flame.x - scale * 50, y: Math.max(0, flame.y - scale * 85), w: scale * 100, h: Math.min(H, flame.y + scale * 85) - Math.max(0, flame.y - scale * 85) }, design.focus);
      ctx.restore();
    }
    text = wide ? { ...text, w: W * 0.8 - scale * 50 - margin * 1.6 } : { ...text, y: H * 0.54, h: H * 0.46 - margin - footerHeight };
  } else if (design.layout === "photo") {
    const area: Box = wide ? { x: W * 0.55, y: 0, w: W * 0.45, h: H } : { x: 0, y: 0, w: W, h: H * 0.56 };
    ctx.save();
    ctx.beginPath();
    ctx.rect(area.x, area.y, area.w, area.h);
    ctx.clip();
    ctx.fillStyle = colours.accent;
    ctx.fill();
    if (media.photo) coverImage(ctx, media.photo, area, design.focus);
    else {
      ctx.fillStyle = colours.background;
      ctx.fill(new Path2D(flamePath(area.x + area.w / 2, area.y + area.h / 2, (area.h * 0.8) / 170)));
    }
    ctx.restore();
    text = wide ? { ...text, w: area.x - margin * 2 } : { ...text, y: area.h + margin, h: H - area.h - margin * 2 - footerHeight };
  }

  if (media.logo) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(margin, margin, logoSize, logoSize, logoSize * 0.22);
    ctx.clip();
    ctx.drawImage(media.logo, margin, margin, logoSize, logoSize);
    ctx.restore();
  }

  drawText(ctx, design, text, colours, media.family, unit);

  if (footerHeight) {
    ctx.fillStyle = colours.text;
    const footer = design.footer.trim();
    let size = unit * 0.032;
    do setFont(ctx, media.family, 600, size);
    while (ctx.measureText(footer).width > text.w && (size *= 0.95) > unit * 0.015);
    ctx.textBaseline = "alphabetic";
    ctx.fillText(footer, margin, H - margin);
  }
}
