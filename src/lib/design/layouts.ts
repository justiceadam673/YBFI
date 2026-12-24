import { Board, fade, inset, mix, type Box, type Line } from "./board";
import type { Mood } from "./colours";
import { solid } from "./types";

export interface Layout {
  key: string;
  label: string;
  moods: Mood[];
  /** How many photos it shows. */
  photos: number;
  draw: (b: Board) => void;
}

/** The short line above the headline, printed small or written by hand. */
const kicker = (b: Board, rest: Line = {}): Line => (b.chance(0.42) ? { word: "kicker", voice: "script", size: 0.08, gap: 0.012, ...rest } : { word: "kicker", voice: "label", size: 0.031, gap: 0.03, ...rest });
const words = (b: Board, size = 0.2, extra: Line[] = []): Line[] => [
  kicker(b), { word: "headline", size, gap: 0.035 }, { word: "detail", size: 0.037, gap: 0.04 }, ...extra, { facts: true, size: 0.035, gap: 0.03 }, { word: "name", voice: "label", size: 0.03 },
];
const bar = (part: string, b: Board, box: Box, color: string) => b.shape(part, "rect", box, color);

/** Room for the bottom line, and what is left above it. */
const withFoot = (b: Board, box: Box, options: Parameters<Board["foot"]>[1] = {}) => {
  const h = b.u * 0.07;
  if (b.words.footer.trim() || (options.withLogo && b.showLogo)) b.foot({ x: box.x, y: box.y + box.h - h, w: box.w, h }, options);
  return { ...box, h: box.h - h - b.u * 0.035 };
};
const topLogo = (b: Board, box: Box, align: "left" | "center" | "right" = "center", size = b.u * 0.12): Box => {
  if (!b.showLogo) return box;
  b.logo(align === "left" ? box.x : align === "right" ? box.x + box.w - size : box.x + (box.w - size) / 2, box.y, size);
  return { ...box, y: box.y + size + b.u * 0.03, h: box.h - size - b.u * 0.03 };
};
const DIVIDERS = ["sparkle", "flame", "leaf", "diamond", "heart", "star"];
const divider = (b: Board): Line => (b.chance(0.5) ? { shape: "line", w: 0.16, h: 0.005, gap: 0.032 } : ((shape) => ({ shape, w: shape === "leaf" ? 0.08 : shape === "flame" ? 0.022 : 0.036, h: 0.036, gap: 0.03 }))(b.choose(...DIVIDERS)));

/** Two halves: side by side on a wide page, one above the other on a tall one. The first is the picture's. */
const split = (b: Board, share: number): [Box, Box] => {
  if (b.wide) {
    const w = b.W * share;
    return b.chance(0.5) ? [{ x: 0, y: 0, w, h: b.H }, { x: w, y: 0, w: b.W - w, h: b.H }] : [{ x: b.W - w, y: 0, w, h: b.H }, { x: 0, y: 0, w: b.W - w, h: b.H }];
  }
  const h = b.H * share;
  return [{ x: 0, y: 0, w: b.W, h }, { x: 0, y: h, w: b.W, h: b.H - h }];
};

/** Puts a shade exactly where the words are, so the rest of the photo stays bright. */
const darkenBehind = (shade: { y: number; h: number }, top: number, bottom: number) => {
  const from = Math.max(top, shade.y - shade.h / 2);
  Object.assign(shade, { y: (from + bottom) / 2, h: bottom - from });
};

const define = (key: string, label: string, moods: string, photos: number, draw: Layout["draw"]): Layout => ({ key, label, moods: moods.split(" ") as Mood[], photos, draw });

/** Designs keep the place of their layout in this list, so add new ones at the end. */
export const LAYOUTS: Layout[] = [
  define("flame", "Flame", "bold modern festive", 1, (b) => {
    const { W, H, u, margin: m, colors: c } = b;
    if (b.chance(0.5)) b.background = b.quiet();
    const h = b.wide ? H * 1.1 : Math.min(H * 0.62, W * 1.25);
    const [x, y] = b.wide ? [W * 0.79, H * 0.5] : [W * 0.68, h * 0.42];
    b.mark("glow", "flame", x + u * 0.035, y + u * 0.02, h, c.second);
    b.photo(0, "flame", { x: x - h * 0.294, y: y - h / 2, w: h * 0.588, h }, { empty: b.loud(c.accent) });
    b.logo(m, m, u * 0.14);
    const box = withFoot(b, inset(b.wide ? { x: 0, y: 0, w: W * 0.6, h: H } : { x: 0, y: h * 0.84, w: W, h: H - h * 0.84 }, m), { align: "left" });
    b.stack(b.wide && b.showLogo ? { ...box, y: box.y + u * 0.16, h: box.h - u * 0.16 } : box, words(b, 0.23), { align: "left", valign: "bottom" });
  }),
  define("split", "Half photo", "modern bold calm", 1, (b) => {
    const { u, margin: m, colors: c } = b;
    const [first, second] = split(b, b.between(0.44, 0.54));
    b.photo(0, "rect", first);
    if (b.chance(0.6)) b.shape("panel", "rect", second, b.quiet());
    const edge = b.u * 0.014;
    bar("edge", b, b.wide ? { x: first.x ? first.x - edge : first.w, y: 0, w: edge, h: b.H } : { x: 0, y: second.y, w: b.W, h: edge }, c.accent);
    const box = withFoot(b, inset(second, m, m * 0.85), { align: "left", withLogo: true });
    b.stack(box, words(b, 0.17, [{ shape: "line", w: 0.12, h: 0.008, gap: 0.035 }]), { align: "left", valign: b.choose("middle", "bottom") });
    if (b.chance(0.5)) b.mark("spark", b.choose("sparkle", "burst", "flame", "star"), first.x + first.w - u * 0.14, first.y + first.h - (b.wide ? u * 0.14 : 0), u * 0.17, c.accent, { angle: 12 });
  }),
  define("arch", "Arch window", "elegant calm festive", 1, (b) => {
    const { W, H, u, margin: m, colors: c } = b;
    if (b.chance(0.5)) b.background = b.quiet(c.bg, 0.08);
    b.shape("frame", b.choose("frame", "double", "brackets"), inset(b.page, m * 0.45), b.shine(c.accent));
    const aw = b.wide ? H * 0.56 : Math.min(W * 0.54, H * 0.33);
    const ah = b.wide ? H * 0.76 : aw * 1.2;
    const ax = b.wide ? W * 0.74 - aw / 2 : (W - aw) / 2;
    const ay = b.wide ? (H - ah) / 2 : m * 1.35;
    b.shape("arch-line", "arch", { x: ax - u * 0.024, y: ay - u * 0.024, w: aw + u * 0.048, h: ah + u * 0.048 }, null, { stroke: { color: c.accent, width: u * 0.005 } });
    b.photo(0, "arch", { x: ax, y: ay, w: aw, h: ah });
    if (b.chance(0.6)) for (const side of [-1, 1]) b.mark(`sprig${side}`, "sprig", ax + aw / 2 + side * (aw / 2 + u * 0.02), ay + ah - u * 0.05, u * 0.22, b.shine(c.accent), { angle: side > 0 ? -55 : -125 });
    const box = b.wide ? { x: m * 1.4, y: m * 1.2, w: W * 0.5 - m, h: H - m * 2.4 } : { x: m * 1.5, y: ay + ah + u * 0.05, w: W - m * 3, h: H - ay - ah - m * 1.75 - u * 0.05 };
    b.stack(withFoot(b, box, { withLogo: true }), words(b, 0.13, [divider(b)]));
  }),
  define("card", "Framed card", "elegant calm festive playful", 0, (b) => {
    const { u, margin: m, colors: c } = b;
    b.background = b.loud();
    const card = inset(b.page, m * b.between(1, 1.5));
    const paper = c.panel;
    b.shape("paper", "rect", card, paper, { radius: b.choose(0, 0, u * 0.04), shadow: { color: "#00000055", blur: u * 0.05, x: 0, y: u * 0.012 } });
    const { accent } = b.inkOn(paper);
    b.shape("frame", b.choose("frame", "double", "brackets"), inset(card, u * 0.03), accent);
    const box = withFoot(b, inset(card, m * 1.35), { on: paper, withLogo: true });
    b.stack(box, words(b, 0.16, [divider(b)]), { on: paper });
  }),
  define("poster", "Big words", "bold modern playful", 0, (b) => {
    const { W, H, u, margin: m, colors: c } = b;
    if (b.chance(0.4)) b.background = b.quiet();
    const strip = u * (b.words.when.trim() || b.words.where.trim() ? 0.2 : b.words.footer.trim() ? 0.12 : 0.03);
    bar("strip", b, { x: 0, y: H - strip, w: W, h: strip }, c.accent);
    if (b.words.when.trim() || b.words.where.trim()) b.stack({ x: m, y: H - strip, w: W - m * 2, h: strip }, [{ facts: true, size: 0.042 }], { on: c.accent, ink: c.onAccent, accent: c.onAccent });
    else b.foot({ x: m, y: H - strip, w: W - m * 2, h: strip }, { ink: c.onAccent });
    const box = { x: m, y: m, w: W - m * 2, h: H - strip - m * 1.8 };
    if (b.showLogo) b.logo(W - m - u * 0.12, m, u * 0.12);
    const label = b.chance(0.5);
    b.stack(box, [
      { word: "kicker", voice: "label", size: 0.034, gap: 0.045, ...(label ? { label: { color: c.accent, round: b.choose(0, 100) }, paint: c.onAccent } : {}), extra: { spacing: 0.06 } },
      { word: "headline", size: 0.42, gap: 0.035 }, { word: "detail", size: 0.042, gap: 0.03 }, { word: "name", voice: "script", size: 0.07 },
    ], { align: "left", valign: "bottom" });
  }),
  define("sunburst", "Sunburst", "playful bold festive", 0, (b) => {
    const { W, H, u, margin: m, colors: c } = b;
    b.background = { type: "pattern", pattern: "rays", base: c.bg, colors: [mix(c.bg, c.accent, b.between(0.16, 0.32))], size: b.between(90, 190), angle: 0, seed: b.recipe.variant };
    const size = Math.min(W - m * 1.4, H * (b.wide ? 0.8 : 0.66));
    const [w, x, y] = [b.wide ? size * 1.45 : size, W / 2, b.wide ? H * 0.44 : H * 0.46];
    const shape = b.choose("burst", "seal", "cookie", "circle");
    b.shape("back", shape, { x: x - w / 2 - u * 0.02, y: y - size / 2 - u * 0.02, w: w + u * 0.04, h: size + u * 0.04 }, c.accent, { angle: 5 });
    b.shape("badge", shape, { x: x - w / 2, y: y - size / 2, w, h: size }, c.panel);
    const hole = { x: x - w * 0.345, y: y - size * 0.31, w: w * 0.69, h: size * 0.62 };
    b.stack(hole, [kicker(b), { word: "headline", size: 0.2, gap: 0.02 }, { word: "detail", size: 0.034 }], { on: c.panel });
    if (!b.wide) {
      b.stack({ x: m, y: y + size / 2 + u * 0.03, w: W - m * 2, h: H - y - size / 2 - u * 0.03 - m - u * 0.09 }, [{ facts: true, size: 0.04, gap: 0.02 }, { word: "name", voice: "label", size: 0.03 }]);
      b.foot({ x: m, y: H - m - u * 0.06, w: W - m * 2, h: u * 0.07 }, { withLogo: true });
    } else b.stack({ x: m * 0.6, y: H - u * 0.1, w: W - m * 1.2, h: u * 0.08 }, [{ facts: true, size: 0.032 }]);
  }),
  define("orbit", "Round photo", "modern playful calm bold", 1, (b) => {
    const { W, H, u, margin: m, colors: c } = b;
    if (b.chance(0.6)) b.background = b.quiet();
    const d = b.wide ? H * 0.84 : Math.min(W * 0.78, H * 0.48);
    const left = b.chance(0.5);
    const [x, y] = b.wide ? [left ? H * 0.46 : W - H * 0.46, H / 2] : [left ? W * 0.36 : W * 0.64, d * 0.5 + m * 0.4];
    b.shape("disc", "circle", { x: x - d * 0.56, y: y - d * 0.44, w: d, h: d }, c.accent);
    b.shape("orbit", "circle", { x: x - d * 0.58, y: y - d * 0.58, w: d * 1.16, h: d * 1.16 }, null, { stroke: { color: c.second, width: u * 0.006, dash: b.choose("dots", "dashes", undefined) } });
    b.photo(0, "circle", { x: x - d / 2, y: y - d / 2, w: d, h: d }, { empty: b.loud(c.second), border: { color: c.bg, width: u * 0.012 } });
    b.mark("planet", "circle", x + (left ? 1 : -1) * d * 0.44, y + d * 0.37, u * 0.1, c.accent);
    b.logo(b.wide ? (left ? W - m - u * 0.13 : m) : left ? W - m - u * 0.14 : m, m, u * 0.14);
    const box = b.wide ? { x: left ? H * 0.98 : m, y: m + u * 0.15, w: W - H * 0.98 - m, h: H - m * 2 - u * 0.15 } : { x: m, y: y + d / 2 + u * 0.03, w: W - m * 2, h: H - y - d / 2 - u * 0.03 - m * 0.8 };
    b.stack(withFoot(b, box, { align: "left" }), words(b, 0.16), { align: "left", valign: b.wide ? "middle" : "bottom" });
  }),
  define("diagonal", "Diagonal", "bold modern", 1, (b) => {
    const { W, H, u, margin: m, colors: c } = b;
    const h = b.wide ? H : H * 0.6;
    if (b.wide) b.photo(0, "rect", { x: W * 0.42, y: 0, w: W * 0.58, h: H });
    else b.photo(0, "rect", { x: 0, y: 0, w: W, h });
    const cut = b.wide ? `M0 0H${b.between(54, 60)}L42 100H0Z` : `M0 ${b.between(42, 50)}L100 34V100H0Z`;
    b.shape("slash", "", { x: 0, y: 0, w: W, h: H }, c.accent, { path: { d: b.wide ? cut.replace(/H([\d.]+)L42/, (_, x) => `H${Number(x) + 3}L45`) : cut.replace(/M0 ([\d.]+)L100 34/, (_, y) => `M0 ${Number(y) - 2}L100 32`), box: 100 } });
    b.shape("sheet", "", { x: 0, y: 0, w: W, h: H }, b.chance(0.6) ? b.quiet() : c.bg, { path: { d: cut, box: 100 } });
    b.logo(m, m, u * 0.13);
    const box = b.wide ? { x: m, y: m + u * 0.15, w: W * 0.4 - m, h: H - m * 2 - u * 0.15 } : { x: m, y: H * 0.51, w: W - m * 2, h: H * 0.49 - m * 0.8 };
    b.stack(withFoot(b, box, { align: "left" }), words(b, 0.18), { align: "left", valign: "bottom" });
  }),
  define("bands", "Pattern bands", "elegant playful festive calm", 0, (b) => {
    const { W, H, u, margin: m, colors: c } = b;
    const h = H * b.between(0.13, 0.19);
    const base = b.choose(c.accent, c.second, c.panel);
    b.shape("top", "rect", { x: 0, y: 0, w: W, h }, b.loud(base));
    b.shape("bottom", "rect", { x: 0, y: H - h, w: W, h }, b.loud(base));
    for (const [part, y] of [["line-top", h], ["line-bottom", H - h - u * 0.012]] as const) bar(part, b, { x: 0, y, w: W, h: u * 0.012 }, c.accent);
    const box = withFoot(b, { x: m, y: h + u * 0.05, w: W - m * 2, h: H - h * 2 - u * 0.1 }, { withLogo: true });
    b.stack(box, words(b, 0.17, [divider(b)]));
  }),
  define("ticket", "Ticket", "playful bold modern", 0, (b) => {
    const { W, H, u, margin: m, colors: c } = b;
    b.background = b.loud();
    const area = b.wide ? inset(b.page, m) : { x: m * 0.8, y: H * (b.tall ? 0.2 : 0.12), w: W - m * 1.6, h: H * (b.tall ? 0.6 : 0.76) };
    b.shape("shadow", "scooped", { ...area, x: area.x + u * 0.016, y: area.y + u * 0.02 }, c.dark);
    b.shape("ticket", "scooped", area, c.panel);
    const stub = b.wide ? { x: area.x + area.w * 0.74, y: area.y, w: area.w * 0.26, h: area.h } : { x: area.x, y: area.y + area.h * 0.74, w: area.w, h: area.h * 0.26 };
    b.shape("tear", "", b.wide ? { x: stub.x, y: area.y + area.h * 0.05, w: 1, h: area.h * 0.9 } : { x: area.x + area.w * 0.05, y: stub.y, w: area.w * 0.9, h: 1 }, null, { path: { d: b.wide ? "M0 0V100" : "M0 0H100", box: 100 }, stroke: { color: c.panelInk, width: u * 0.006, dash: "dashes" } });
    const main = b.wide ? { ...area, w: area.w * 0.74 } : { ...area, h: area.h * 0.74 };
    b.stack(inset(main, m * 1.1, m * 0.9), [kicker(b), { word: "headline", size: 0.22, gap: 0.03 }, { word: "detail", size: 0.036, gap: 0.03 }, { word: "name", voice: "label", size: 0.028 }], { on: c.panel });
    b.stack(withFoot(b, inset(stub, m * 0.75, m * 0.5), { on: c.panel, withLogo: true }), [{ facts: true, size: 0.036 }], { on: c.panel });
  }),
  define("greetings", "Postcard photo", "calm playful elegant festive", 1, (b) => {
    const { W, u, margin: m, colors: c } = b;
    b.background = solid(c.light);
    const area = inset(b.page, m * 0.55);
    b.photo(0, "rect", area, { empty: b.quiet(mix(c.dark, c.all[1], 0.4), 0.5) });
    const shade = b.shape("shade", "rect", area, { type: "gradient", colors: [fade(c.dark, 0), fade(c.dark, 0.55), fade(c.dark, 0.9)], angle: 90 });
    b.logo(W - m * 1.2 - u * 0.13, m * 1.2, u * 0.13);
    const set = b.stack(withFoot(b, inset(area, m), { ink: "#ffffff" }), [kicker(b, { paint: c.light }), { word: "headline", size: 0.2, voice: b.choose("display", "script"), gap: 0.02 }, { word: "detail", size: 0.035, gap: 0.025 }, { facts: true, size: 0.032, gap: 0.02 }, { word: "name", voice: "script", size: 0.06 }], { ink: "#ffffff", accent: "#ffffff", valign: "bottom", align: b.choose("left", "center") });
    darkenBehind(shade, set.y - u * 0.16, area.y + area.h);
  }),
  define("postcard-back", "Postcard back", "calm elegant playful festive", 0, (b) => {
    const { W, H, u, margin: m, colors: c } = b;
    b.background = solid(c.light);
    const ink = c.dark;
    b.shape("edge", "", b.page, b.loud(c.light), { path: { d: "M0 0H100V100H0ZM2.6 3.4V96.6H97.4V3.4Z", box: 100 } });
    const left = b.wide ? { x: m, y: m, w: W * 0.5 - m * 1.6, h: H - m * 2 } : { x: m, y: m, w: W - m * 2, h: H * 0.57 - m };
    const right = b.wide ? { x: W * 0.5 + m * 0.6, y: m, w: W * 0.5 - m * 1.6, h: H - m * 2 } : { x: m, y: H * 0.62, w: W - m * 2, h: H * 0.38 - m };
    bar("middle", b, b.wide ? { x: W / 2 - u * 0.002, y: m * 1.3, w: u * 0.004, h: H - m * 2.6 } : { x: m, y: H * 0.59, w: W - m * 2, h: u * 0.004 }, mix(c.light, ink, 0.4));
    const accent = mix(b.colors.bg === c.light ? c.accent : c.bg, ink, 0.15);
    const stamp = u * 0.17;
    b.shape("stamp", "seal", { x: right.x + right.w - stamp, y: right.y, w: stamp, h: stamp * 1.15 }, accent);
    b.mark("stamp-mark", b.choose("flame", "dove", "heart", "crown"), right.x + right.w - stamp / 2, right.y + stamp * 0.575, stamp * 0.6, c.light);
    const top = right.y + stamp * 1.5;
    const gap = (right.y + right.h - top) / 4;
    for (let i = 0; i < 4; i += 1) bar(`address-${i}`, b, { x: right.x, y: top + gap * (i + 0.4), w: right.w, h: u * 0.003 }, mix(c.light, ink, 0.55));
    b.stack(withFoot(b, left, { align: "left", ink, withLogo: true }), [{ word: "headline", voice: "script", size: 0.09, gap: 0.03, paint: accent }, { word: "detail", size: 0.044, gap: 0.03 }, { facts: true, size: 0.034, gap: 0.03 }, { word: "name", voice: "script", size: 0.065 }], { align: "left", valign: "top", on: c.light });
  }),
  define("cover", "Full photo", "bold modern elegant calm", 1, (b) => {
    const { u, margin: m, colors: c } = b;
    b.photo(0, "rect", b.page, { empty: b.quiet(mix(c.dark, c.all[1], 0.45), 0.55) });
    const up = b.chance(0.25);
    const shade = b.shape("shade", "rect", b.page, { type: "gradient", colors: [fade(c.dark, 0), fade(c.dark, 0.6), fade(c.dark, 0.78), fade(c.dark, 0.94)], angle: up ? 270 : 90 });
    if (b.chance(0.4)) b.shape("frame", "frame", inset(b.page, m * 0.5), "#ffffff");
    b.logo(up || b.chance(0.5) ? m : b.W - m - u * 0.13, up ? b.H - m - u * 0.13 : m, u * 0.13);
    const box = inset(b.page, m, m);
    const set = b.stack(up ? { ...box, h: box.h - u * 0.16 } : withFoot(b, box, { align: "left", ink: "#ffffff" }), [{ word: "kicker", voice: "label", size: 0.032, gap: 0.03 }, { word: "headline", size: 0.2, gap: 0.03 }, { shape: "line", w: 0.14, h: 0.008, gap: 0.035 }, { word: "detail", size: 0.037, gap: 0.03 }, { facts: true, size: 0.035, gap: 0.02 }, { word: "name", voice: "script", size: 0.065 }], { align: "left", valign: up ? "top" : "bottom", on: c.dark, ink: "#ffffff" });
    if (up) darkenBehind(shade, 0, set.bottom + u * 0.2);
    else darkenBehind(shade, set.y - u * 0.2, b.H);
  }),
  define("mosaic", "Tiles", "modern playful bold", 2, (b) => {
    const { W, H, u, colors: c } = b;
    const [columns, rows] = b.wide ? [4, 2] : b.tall ? [2, 4] : [3, 4];
    const [w, h] = [W / columns, H / rows];
    const at = (column: number, row: number, across = 1, down = 1): Box => ({ x: column * w, y: row * h, w: w * across + 0.5, h: h * down + 0.5 });
    const fills = [c.accent, c.second, c.panel, mix(c.bg, c.ink, 0.12)];
    let tile = 0;
    const word: Box = b.wide ? at(0, 0, 2, 2) : b.tall ? at(0, 1, 2, 2) : at(0, 1, 3, rows - 2);
    for (let row = 0; row < rows; row += 1) for (let column = 0; column < columns; column += 1) {
      const box = at(column, row);
      if (box.x >= word.x - 1 && box.x < word.x + word.w - 1 && box.y >= word.y - 1 && box.y < word.y + word.h - 1) continue;
      const base = fills[tile % 4];
      if (tile === 1 || tile === (b.wide ? 2 : 3)) b.photo(tile === 1 ? 0 : 1, "rect", box, { empty: b.loud(c.panel, 0.7) });
      else {
        b.shape(`tile-${tile}`, "rect", box, base);
        const figure = b.choose("quarter", "half", "circle", "leaf", "flame", "sparkle", "clover", "triangle", "arch");
        const pad = figure === "quarter" ? 0 : Math.min(w, h) * 0.16;
        const next = b.choose(...fills.filter((fill) => fill !== base));
        const side = Math.min(w, h) - pad * 2;
        b.shape(`figure-${tile}`, figure, figure === "quarter" ? box : { x: box.x + (box.w - side) / 2, y: box.y + (box.h - side) / 2, w: figure === "flame" ? side * 0.6 : side, h: side }, next, { angle: figure === "quarter" ? 0 : b.choose(0, 0, 90) });
      }
      tile += 1;
    }
    b.stack(withFoot(b, inset(word, u * 0.06, u * 0.05), { align: "left", withLogo: true }), words(b, 0.17), { align: "left" });
  }),
  define("quote", "Quote", "calm modern elegant", 0, (b) => {
    const { W, H, u, margin: m, colors: c } = b;
    if (b.chance(0.7)) b.background = b.quiet(c.bg, 0.1, 1.3);
    b.text("quote-mark", "headline", { x: m * 0.8, y: m * 0.4, w: u * 0.4, h: u * 0.34 }, u * (b.wide ? 0.42 : 0.6), { text: "“", word: undefined, voice: "display", paint: c.accent, valign: "top", fit: false });
    bar("side", b, { x: 0, y: H * 0.3, w: u * 0.022, h: H * 0.4 }, c.accent);
    const box = withFoot(b, { x: m * 1.3, y: u * (b.wide ? 0.25 : 0.34), w: W - m * 2.6, h: H - u * (b.wide ? 0.25 : 0.34) - m }, { align: "left", withLogo: true });
    b.stack(box, [{ word: "headline", size: 0.12, gap: 0.045, extra: { leading: 1.16 } }, { shape: "line", w: 0.12, h: 0.008, gap: 0.03 }, { word: "detail", size: 0.04, gap: 0.02, extra: { weight: 700 } }, { word: "name", voice: "script", size: 0.065, gap: 0.045 }, { word: "kicker", voice: "label", size: 0.026, gap: 0.02 }, { facts: true, size: 0.03 }], { align: "left" });
  }),
  define("wreath", "Wreath", "elegant festive calm", 0, (b) => {
    const { W, H, u, margin: m, colors: c } = b;
    b.background = b.quiet(c.bg, 0.07);
    const d = Math.min(W * 0.98, H * (b.wide ? 1.02 : 0.74));
    const [x, y] = [b.wide ? W * 0.5 : W / 2, b.wide ? H * 0.5 : H * 0.44];
    b.shape("wreath", b.choose("wreath", "garland"), { x: x - d / 2, y: y - d / 2, w: d, h: d }, b.shine(c.accent));
    const w = d * (b.wide ? 0.6 : 0.56);
    b.stack({ x: x - w / 2, y: y - d * 0.27, w, h: d * 0.54 }, [kicker(b), { word: "headline", size: 0.12, gap: 0.02 }, { word: "detail", size: 0.03, gap: 0.02 }, { word: "name", voice: "script", size: 0.055 }]);
    if (!b.wide) b.stack(withFoot(b, { x: m, y: y + d / 2 + u * 0.01, w: W - m * 2, h: H - y - d / 2 - m * 0.7 - u * 0.01 }, { withLogo: true }), [{ facts: true, size: 0.036 }]);
    else {
      b.stack({ x: x + d / 2, y: H * 0.3, w: W - x - d / 2 - m * 0.5, h: H * 0.4 }, [{ word: "when", size: 0.032, extra: { weight: 700 } }, { word: "where", size: 0.032 }]);
      b.logo(m, H / 2 - u * 0.075, u * 0.15);
    }
  }),
  define("garden", "Leafy corners", "elegant calm festive", 0, (b) => {
    const { W, H, u, margin: m, colors: c } = b;
    if (b.chance(0.5)) b.background = b.quiet(c.bg, 0.06);
    const shape = b.choose("corner", "flowers");
    const s = u * b.between(0.33, 0.4);
    b.shape("corner-1", shape, { x: 0, y: 0, w: s, h: s }, b.shine(c.accent));
    b.shape("corner-2", shape, { x: W - s, y: H - s, w: s, h: s }, b.shine(c.accent), { angle: 180 });
    if (b.chance(0.4)) { b.shape("corner-3", shape, { x: W - s * 0.7, y: 0, w: s * 0.7, h: s * 0.7 }, c.second, { angle: 90 }); b.shape("corner-4", shape, { x: 0, y: H - s * 0.7, w: s * 0.7, h: s * 0.7 }, c.second, { angle: 270 }); }
    else b.shape("frame", "frame", inset(b.page, m * 0.55), fade(c.accent, 0.6));
    const box = inset(b.page, b.wide ? W * 0.2 : u * 0.18, b.wide ? m * 1.1 : u * 0.18);
    b.stack(withFoot(b, topLogo(b, box, "center", u * 0.12)), words(b, 0.13, [divider(b)]));
  }),
  define("party", "Party", "playful festive bold", 0, (b) => {
    const { W, H, u, margin: m, colors: c } = b;
    b.background = { type: "pattern", pattern: "confetti", base: c.bg, colors: [c.accent, c.second, c.panel, mix(c.bg, c.ink, 0.35)], size: u * 0.11, angle: 0, seed: b.recipe.variant };
    b.shape("bunting", "bunting", { x: -W * 0.01, y: 0, w: W * 1.02, h: u * 0.2 }, c.accent);
    const cx = W / 2;
    const d = { w: Math.min(W * 0.9, H * 1.5), h: H * (b.wide ? 0.74 : 0.64) };
    const card = { x: cx - d.w / 2, y: b.wide ? H * 0.2 : H * 0.18, ...d };
    b.shape("card", b.choose("pebble", "blob", "rect"), card, c.panel, { radius: u * 0.07 });
    b.stack(inset(card, d.w * 0.13, d.h * 0.13), [kicker(b), { word: "headline", size: 0.2, gap: 0.03 }, { word: "detail", size: 0.038, gap: 0.03 }, { facts: true, size: 0.036, gap: 0.025 }, { word: "name", voice: "script", size: 0.07 }], { on: c.panel });
    const icon = b.choose("cake", "gift", "balloon", "crown", "star");
    b.mark("icon-1", icon, card.x + u * 0.1, card.y + card.h - u * 0.01, u * 0.22, c.accent, { angle: -10 });
    b.mark("icon-2", b.choose("balloon", "star", "heart"), card.x + card.w - u * 0.09, card.y + u * 0.06, u * 0.2, c.accent, { angle: 10 });
    if (!b.wide) {
      const low = { x: W * 0.14, y: H - m - u * 0.07, w: W * 0.72, h: u * 0.09 };
      if (b.words.footer.trim()) b.shape("low", "pill", low, c.panel);
      b.foot(inset(low, u * 0.04, u * 0.012), { on: c.panel, withLogo: true });
    }
  }),
  define("retro", "Retro stripes", "playful bold modern", 0, (b) => {
    const { W, H, u, margin: m, colors: c } = b;
    const stripes = [c.accent, c.second, c.panel === c.bg ? c.dark : c.panel, mix(c.bg, c.ink, 0.25)];
    const right = b.chance(0.5);
    const round = b.chance(0.5);
    const top = Math.max(H * 0.44, u * 0.62);
    // The bands end above the words.
    const span = b.wide ? H * 0.8 : Math.min(W * 0.82, top);
    stripes.forEach((color, i) => {
      const r = (b.wide ? H * 1.5 : W * 1.24) - i * u * 0.17;
      if (round) b.shape(`stripe-${i}`, "circle", { x: (right ? W : 0) - r / 2, y: -r / 2, w: r, h: r }, color);
      else {
        // A band across the corner, from the top edge to the side.
        const [far, near] = [0.98 - i * 0.15, 0.98 - (i + 1) * 0.15].map((share) => share * 100);
        b.shape(`stripe-${i}`, "", { x: right ? W - span : 0, y: 0, w: span, h: span }, color, { path: { d: right ? `M${100 - far} 0H${100 - near}L100 ${near}V${far}Z` : `M${far} 0H${near}L0 ${near}V${far}Z`, box: 100 } });
      }
    });
    if (round) b.shape("stripe-end", "circle", { x: (right ? W : 0) - u * 0.3, y: -u * 0.3, w: u * 0.6, h: u * 0.6 }, c.bg);
    b.logo(right ? m : W - m - u * 0.13, m, u * 0.13);
    const box = b.wide ? { x: right ? m : W * 0.36, y: m + u * 0.14, w: W * 0.64 - m, h: H - m * 2 - u * 0.14 } : { x: m, y: top, w: W - m * 2, h: H - top - m * 0.8 };
    b.stack(withFoot(b, box, { align: "left" }), words(b, 0.2), { align: "left", valign: "bottom" });
  }),
  define("sunrise", "Sunrise", "calm modern festive playful", 0, (b) => {
    const { W, H, u, margin: m, colors: c } = b;
    b.background = { type: "gradient", colors: [c.bg, mix(c.bg, c.accent, 0.42)], angle: 90 };
    const base = H - u * 0.34;
    const d = u * (b.wide ? 0.42 : H > W * 1.15 ? 0.62 : 0.44);
    if (b.chance(0.6)) for (const [i, grow] of [1.7, 1.35].entries()) b.shape(`halo-${i}`, "circle", { x: W / 2 - (d * grow) / 2, y: base - (d * grow) / 2, w: d * grow, h: d * grow }, fade(c.accent, 0.22));
    b.shape("sun", "circle", { x: W / 2 - d / 2, y: base - d / 2, w: d, h: d }, c.accent);
    [mix(c.bg, c.second, 0.6), mix(c.bg, c.dark, 0.25), mix(c.bg, c.dark, 0.75)].forEach((color, i) => b.shape(`hill-${i}`, "wavy", { x: -W * (0.1 + i * 0.12), y: H - u * (0.431 - i * 0.03), w: W * (1.35 + i * 0.1), h: u * (0.631 - i * 0.03) }, color));
    b.stack(topLogo(b, { x: m, y: m, w: W - m * 2, h: base - d * 0.5 - m - u * 0.02 }, "center", u * 0.11), [kicker(b), { word: "headline", size: 0.17, gap: 0.025 }, { word: "detail", size: 0.036, gap: 0.02 }, { word: "name", voice: "script", size: 0.06 }]);
    const low = mix(c.bg, c.dark, 0.75);
    b.stack(withFoot(b, { x: m, y: H - u * 0.2, w: W - m * 2, h: u * 0.17 }, { on: low }), [{ facts: true, size: 0.036 }], { on: low });
  }),
  define("speakers", "Speakers", "bold modern elegant", 3, (b) => {
    const { W, H, u, margin: m, colors: c } = b;
    b.background = b.quiet();
    const count = Math.min(3, b.photos.length || (b.wide || b.tall ? 2 : 3));
    const shape = b.choose("arch", "circle", "rect", "flame");
    const area = b.wide ? { x: W * 0.5, y: m, w: W * 0.5 - m, h: H - m * 2 } : { x: m, y: H * 0.4, w: W - m * 2, h: H * 0.34 };
    const gap = u * 0.025;
    const w = (area.w - gap * (count - 1)) / count;
    const h = shape === "circle" ? Math.min(w, area.h) : Math.min(area.h, w * (shape === "flame" ? 1.7 : 1.5));
    const pw = shape === "circle" ? h : shape === "flame" ? h / 1.7 : w;
    const y = area.y + (area.h - h) / 2;
    if (b.chance(0.6)) bar("belt", b, { x: b.wide ? area.x - gap : 0, y: y + h * 0.45, w: b.wide ? area.w + gap + m : W, h: h * 0.4 }, c.accent);
    for (let i = 0; i < count; i += 1) b.photo(i, shape, { x: area.x + i * (w + gap) + (w - pw) / 2, y, w: pw, h }, { border: { color: c.bg, width: u * 0.012 }, empty: b.loud([c.second, c.accent, c.panel][i], 0.8), radius: u * 0.03, focusY: 0.2 });
    if (b.wide) return void b.stack(withFoot(b, { x: m, y: m, w: W * 0.5 - m * 2, h: H - m * 2 }, { align: "left", withLogo: true }), words(b, 0.16), { align: "left" });
    b.stack(topLogo(b, { x: m, y: m, w: W - m * 2, h: H * 0.4 - m * 1.4 }, "center", u * 0.09), [kicker(b), { word: "headline", size: 0.18 }]);
    b.stack(withFoot(b, { x: m, y: H * 0.76, w: W - m * 2, h: H * 0.24 - m * 0.7 }), [{ word: "name", voice: "label", size: 0.036, gap: 0.02 }, { word: "detail", size: 0.032, gap: 0.02 }, { facts: true, size: 0.034 }]);
  }),
  define("deco", "Art deco", "elegant festive bold", 0, (b) => {
    const { W, H, u, margin: m, colors: c } = b;
    const metal = b.shine(c.accent);
    b.shape("frame", "deco", inset(b.page, m * 0.4), metal);
    const fan = u * (b.wide ? 0.2 : 0.34);
    const rays = Array.from({ length: 13 }, (_, i) => { const a = Math.PI + (i / 12) * Math.PI; return `M50 100L${(50 + Math.cos(a) * 50).toFixed(1)} ${(100 + Math.sin(a) * 100).toFixed(1)}`; }).join("");
    for (const [part, y, angle] of [["fan-top", m * 1.05, 180], ["fan-bottom", H - m * 1.05 - fan / 2, 0]] as const) b.shape(part, "", { x: (W - fan) / 2, y, w: fan, h: fan / 2 }, null, { angle, path: { d: `${rays}M0 100A50 100 0 0 1 100 100Z`, box: 100 }, stroke: { color: c.accent, width: u * 0.004 } });
    const top = m * 1.05 + fan / 2 + u * 0.025;
    b.stack(withFoot(b, { x: m * 1.7, y: top, w: W - m * 3.4, h: H - top * 2 }, { withLogo: true }), [{ word: "kicker", voice: "label", size: 0.028, gap: 0.03, extra: { spacing: 0.24 } }, { word: "headline", size: 0.15, gap: 0.03, paint: metal }, divider(b), { word: "detail", size: 0.034, gap: 0.03 }, { facts: true, size: 0.032, gap: 0.025 }, { word: "name", voice: "script", size: 0.06 }]);
  }),
  define("snapshots", "Snapshots", "playful calm modern festive", 2, (b) => {
    const { W, H, u, margin: m, colors: c } = b;
    b.background = b.quiet(c.bg, 0.13);
    const s = b.wide ? H * 0.58 : Math.min(W * 0.52, H * 0.34);
    const spots: [number, number, number][] = b.wide ? [[W * 0.72, H * 0.6, 7], [W * 0.62, H * 0.36, -8]] : [[W * 0.68, s * 0.86, 7], [W * 0.35, s * 0.68, -8]];
    spots.forEach(([x, y, angle], i) => {
      const slot = 1 - i;
      const shadow = { color: "#00000059", blur: u * 0.03, x: 0, y: u * 0.012 };
      b.shape(`print-${slot}`, "rect", { x: x - s / 2, y: y - s * 0.58, w: s, h: s * 1.16 }, "#ffffff", { angle, shadow });
      const turn = (angle * Math.PI) / 180;
      const [px, py] = [x + Math.sin(turn) * s * 0.09, y - Math.cos(turn) * s * 0.09];
      b.photo(slot, "rect", { x: px - s * 0.44, y: py - s * 0.43, w: s * 0.88, h: s * 0.86 }, { angle });
      const [tx, ty] = [x + Math.sin(turn) * s * 0.57, y - Math.cos(turn) * s * 0.57];
      b.shape(`tape-${slot}`, "rect", { x: tx - s * 0.15, y: ty - s * 0.04, w: s * 0.3, h: s * 0.08 }, fade(c.accent, 0.85), { angle: angle * 1.8 });
    });
    const box = b.wide ? { x: m, y: m, w: W * 0.42, h: H - m * 2 } : { x: m, y: s * 1.52, w: W - m * 2, h: H - s * 1.52 - m * 0.8 };
    b.stack(withFoot(b, box, { align: b.wide ? "left" : "center", withLogo: true }), words(b, 0.15), { align: b.wide ? "left" : "center" });
  }),
  define("bethlehem", "Star night", "festive elegant calm", 0, (b) => {
    const { W, H, u, margin: m, colors: c } = b;
    const sky = c.dark;
    b.background = { type: "pattern", pattern: "night", base: sky, colors: ["#ffffff", c.light, mix(c.all[2], "#ffffff", 0.3)], size: u * 0.12, angle: 0, seed: b.recipe.variant };
    const gold = mix(c.all[2], "#ffffff", 0.12);
    const [x, y] = [b.wide ? W * 0.78 : W / 2, H * (b.wide ? 0.32 : 0.2)];
    b.shape("halo", "circle", { x: x - u * 0.3, y: y - u * 0.3, w: u * 0.6, h: u * 0.6 }, { type: "gradient", colors: [fade(gold, 0.55), fade(gold, 0)], angle: 0, round: true });
    b.mark("star", "nativity", x, y + u * 0.03, u * 0.38, gold);
    [mix(sky, c.all[1], 0.55), mix(sky, c.all[1], 0.25)].forEach((color, i) => b.shape(`hill-${i}`, "wavy", { x: -W * 0.05 - i * W * 0.2, y: H * (0.8 + i * 0.05), w: W * 1.35, h: H * 0.3 }, color));
    if (b.chance(0.7)) b.mark("church", b.choose("church", "tree"), W * (b.wide ? 0.66 : 0.8), H * 0.8, u * 0.16, mix(sky, c.all[1], 0.12));
    const box = b.wide ? { x: m, y: m, w: W * 0.54, h: H * 0.78 - m } : { x: m, y: H * 0.36, w: W - m * 2, h: H * 0.41 };
    b.stack(box, [kicker(b, { paint: gold }), { word: "headline", size: 0.18, gap: 0.03 }, { word: "detail", size: 0.038, gap: 0.025 }, { word: "name", voice: "script", size: 0.065, paint: gold }], { ink: "#ffffff", accent: gold, align: b.wide ? "left" : "center" });
    b.stack(withFoot(b, { x: m, y: H * (b.wide ? 0.8 : 0.86), w: W - m * 2, h: H * (b.wide ? 0.2 : 0.14) - m * 0.4 }, { ink: "#ffffff", withLogo: true, align: b.wide ? "left" : "center" }), [{ facts: true, size: 0.034 }], { ink: "#ffffff", accent: gold });
  }),
  define("echo", "Echo", "bold modern playful", 0, (b) => {
    const { W, H, u, margin: m, colors: c } = b;
    const area = withFoot(b, topLogo(b, inset(b.page, m, m * 0.8), "left", u * 0.1), { align: "left" });
    const short = b.words.headline.length < 34;
    const low = b.stack({ ...area, y: area.y + area.h * 0.68, h: area.h * 0.32 }, [{ word: "kicker", voice: "label", size: 0.032, gap: 0.02 }, { word: "detail", size: 0.036, gap: 0.025 }, { facts: true, size: 0.036, gap: 0.02 }, { word: "name", voice: "script", size: 0.06 }], { align: "left", valign: "bottom" });
    const room = { ...area, h: low.y - area.y - u * 0.03 };
    const rows = short ? (b.wide ? 3 : 4) : 1;
    const h = room.h / rows;
    const solidRow = Math.min(rows - 1, 1);
    for (let i = 0; i < rows; i += 1) if (i !== solidRow) b.text(`echo-${i}`, "headline", { ...room, y: room.y + i * h, h }, u * 0.5, { voice: "display", outline: { color: fade(c.accent, 0.75), width: 12, hollow: true } });
    b.text("headline", "headline", { ...room, y: room.y + solidRow * h, h }, u * 0.5, { voice: "display", paint: short ? c.accent : c.ink });
    if (b.chance(0.5)) b.mark("spark", b.choose("sparkle", "flame", "burst"), W - m * 1.4, H - m * 2, u * 0.16, c.second, { angle: 14 });
  }),
  define("brush", "Brush stroke", "bold playful modern", 1, (b) => {
    const { W, H, u, margin: m, colors: c } = b;
    b.background = b.quiet(c.bg, 0.12);
    const top = b.wide ? { x: W * 0.46, y: 0, w: W * 0.54, h: H } : { x: 0, y: -u * 0.02, w: W, h: H * 0.5 };
    b.photo(0, b.wide ? "rect" : "torn", { ...top, x: top.x - (b.wide ? 0 : u * 0.03), w: top.w + (b.wide ? 0 : u * 0.06) });
    b.logo(m, m, u * 0.13);
    const stroke = b.wide ? { x: m * 0.4, y: H * 0.3, w: W * 0.6, h: H * 0.34 } : { x: m * 0.3, y: H * 0.42, w: W - m * 0.6, h: H * 0.21 };
    b.shape("stroke", "brush", stroke, c.accent, { angle: -3 });
    b.text("headline", "headline", inset(stroke, stroke.w * 0.09, stroke.h * 0.22), u * 0.2, { voice: "display", align: "center", paint: c.onAccent, angle: -3 });
    b.text("kicker", "kicker", { x: stroke.x + m, y: stroke.y - u * 0.1, w: stroke.w - m * 2, h: u * 0.09 }, u * 0.075, { voice: "script", align: b.wide ? "left" : "center", paint: b.wide ? c.ink : "#ffffff", shadow: b.wide ? undefined : { color: "#000000b0", blur: u * 0.02, x: 0, y: u * 0.004 } });
    const y = stroke.y + stroke.h + u * 0.03;
    b.stack(withFoot(b, { x: m, y, w: b.wide ? W * 0.42 - m : W - m * 2, h: H - y - m * 0.8 }, { align: b.wide ? "left" : "center" }), [{ word: "detail", size: 0.04, gap: 0.03 }, { facts: true, size: 0.038, gap: 0.03 }, { word: "name", voice: "label", size: 0.03 }], { align: b.wide ? "left" : "center" });
  }),
  define("seal", "Seal", "calm elegant playful modern", 0, (b) => {
    const { W, H, u, margin: m, colors: c } = b;
    b.background = b.loud();
    const d = Math.min(W * 0.94, H * (b.wide ? 0.94 : 0.72));
    const [w, y] = [b.wide ? Math.min(W * 0.8, d * 1.35) : d, b.wide ? H / 2 : H * 0.45];
    const box = { x: (W - w) / 2, y: y - d / 2, w, h: d };
    b.shape("seal", b.choose("circle", "seal", "cookie", "clover"), box, c.panel, { shadow: { color: "#00000040", blur: u * 0.04, x: 0, y: u * 0.01 } });
    const { accent } = b.inkOn(c.panel);
    b.shape("ring", "ring", inset(box, w * 0.075, d * 0.075), accent);
    b.mark("mark", b.choose("dove", "flame", "heart", "crown", "cross", "sprig", "bible"), W / 2, y - d * 0.29, d * 0.12, accent);
    b.stack({ x: W / 2 - w * 0.33, y: y - d * 0.21, w: w * 0.66, h: d * 0.5 }, [kicker(b), { word: "headline", size: 0.15, gap: 0.025 }, { word: "detail", size: 0.032, gap: 0.02 }, { word: "name", voice: "script", size: 0.055 }], { on: c.panel });
    if (!b.wide) {
      const low = { x: m, y: y + d / 2 + u * 0.025, w: W - m * 2, h: H - y - d / 2 - u * 0.025 - m * 0.5 };
      b.shape("low", "pill", low, c.panel);
      b.stack(withFoot(b, inset(low, u * 0.08, u * 0.02), { on: c.panel, withLogo: true }), [{ facts: true, size: 0.034 }], { on: c.panel });
    }
  }),
  define("minimal", "Quiet space", "modern calm elegant", 0, (b) => {
    const { W, H, u, margin: m, colors: c } = b;
    const shape = b.choose("circle", "flame", "arch", "quarter", "blob", "leaf", "half");
    const s = u * b.between(0.42, 0.62);
    b.shape("form", shape, { x: W - s * 0.86, y: b.wide ? (H - s) / 2 : m * 0.6, w: shape === "flame" ? s * 0.6 : s, h: s }, b.chance(0.5) ? b.loud(c.accent, 0.8) : c.accent, { angle: shape === "quarter" ? 90 : 0 });
    b.logo(m, m, u * 0.12);
    const top = b.wide ? m + u * 0.14 : m * 0.6 + s + u * 0.04;
    b.stack(withFoot(b, { x: m, y: top, w: b.wide ? W - s - m * 1.6 : W - m * 2, h: H - top - m }, { align: "left" }), [{ word: "kicker", voice: "label", size: 0.026, gap: 0.03 }, { word: "headline", size: 0.13, gap: 0.03 }, { word: "detail", size: 0.034, gap: 0.05 }, { shape: "line", w: 0.86, h: 0.0025, gap: 0.03 }, { facts: true, size: 0.03, gap: 0.02 }, { word: "name", voice: "label", size: 0.026 }], { align: "left", valign: "bottom" });
  }),
  define("window", "Stained glass", "elegant bold festive calm", 0, (b) => {
    const { W, H, u, margin: m, colors: c } = b;
    const h = b.wide ? H * 0.86 : Math.min(H * 0.44, W * 0.86);
    const w = b.wide ? H * 0.62 : h * 0.78;
    const [x, y] = b.wide ? [W - w - m, (H - h) / 2] : [(W - w) / 2, m * 0.9];
    b.shape("glass", "arch", { x, y, w, h }, { type: "pattern", pattern: "glass", base: c.dark, colors: c.all.slice(1), size: u * 0.09, angle: 0, seed: b.recipe.variant });
    b.shape("lead", "arch", { x, y, w, h }, null, { stroke: { color: c.accent, width: u * 0.014 } });
    b.mark("cross", b.choose("cross", "cross", "dove", "flame"), x + w / 2, y + h * 0.55, h * 0.5, c.light, { shadow: { color: `${c.dark}cc`, blur: u * 0.04, x: 0, y: 0 } });
    if (b.wide) return void b.stack(withFoot(b, { x: m, y: m, w: x - m * 2, h: H - m * 2 }, { align: "left", withLogo: true }), words(b, 0.16), { align: "left" });
    b.stack(withFoot(b, { x: m, y: y + h + u * 0.04, w: W - m * 2, h: H - y - h - u * 0.04 - m * 0.8 }, { withLogo: true }), words(b, 0.14, [divider(b)]));
  }),
  define("invitation", "Invitation", "elegant calm festive", 0, (b) => {
    const { W, H, u, margin: m, colors: c } = b;
    b.background = b.quiet(c.bg, 0.05);
    const metal = b.shine(c.accent);
    b.shape("frame", b.choose("double", "frame", "brackets"), inset(b.page, m * 0.5), metal);
    const top = u * (b.wide ? 0.1 : 0.16);
    b.mark("crest", b.choose("crown", "dove", "heart", "sprig", "bloom", "cross"), W / 2, m + top * 0.62, top * 0.8, metal);
    b.stack(withFoot(b, { x: m * 1.8, y: m + top * 1.2, w: W - m * 3.6, h: H - m * 2.1 - top * 1.2 }, { withLogo: true }), [
      { word: "kicker", voice: "body", size: 0.036, gap: 0.03 }, { word: "headline", voice: b.choose("script", "display"), size: 0.17, gap: 0.025, paint: metal },
      { word: "detail", size: 0.036, gap: 0.035 }, divider(b), { facts: true, size: 0.034, gap: 0.03 }, { word: "name", voice: "script", size: 0.06 },
    ]);
  }),
  define("stage", "Stage lights", "bold modern festive", 1, (b) => {
    const { W, H, u, margin: m, colors: c } = b;
    b.background = { type: "pattern", pattern: b.choose("beams", "glow", "bokeh"), base: c.dark, colors: [c.all[2], c.all[1], c.all[3]], size: u * 0.12, angle: 0, seed: b.recipe.variant };
    const gold = c.all[2];
    if (b.photos[0]) {
      const h = b.wide ? H * 0.86 : H * 0.44;
      const w = b.wide ? H * 0.8 : W * 0.72;
      b.photo(0, "rect", { x: b.wide ? W - w - m : (W - w) / 2, y: b.wide ? H - h : m, w, h }, { radius: b.wide ? 0 : u * 0.04 });
    }
    const y = b.photos[0] && !b.wide ? H * 0.44 + m * 1.3 : m;
    const box = { x: m, y, w: b.wide ? W * (b.photos[0] ? 0.52 : 1) - m * 2 : W - m * 2, h: H - y - m };
    const align = b.wide && b.photos[0] ? "left" : "center";
    b.stack(withFoot(b, b.photos[0] ? box : topLogo(b, box, align), { align, ink: "#ffffff", withLogo: Boolean(b.photos[0]) }), [
      kicker(b, { paint: gold }), { word: "headline", size: 0.24, gap: 0.035, extra: b.chance(0.5) ? { lift: { color: mix(c.dark, c.all[1], 0.7), depth: 22 } } : { shadow: { color: `${gold}aa`, blur: u * 0.05, x: 0, y: 0 } } },
      { word: "detail", size: 0.04, gap: 0.035 }, { facts: true, size: 0.038, gap: 0.03 }, { word: "name", voice: "label", size: 0.032 },
    ], { ink: "#ffffff", accent: gold, align });
  }),
];
