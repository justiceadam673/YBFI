import { type Film, type FilmPhoto, type FilmPlan, lineAt, type Scene, type Tint } from "@/lib/film";
import { LEVELS_A_SECOND } from "@/lib/filmCut";
import { coverScale, flamePath } from "@/lib/flame";

/** Draws a ministry video, one moment at a time, in the ministry's colours, type and flame. */
export interface FilmParts {
  plan: FilmPlan;
  film: Film;
  pictures: Map<string, ImageBitmap>;
  /** How loud each clip is, 0 to 1, LEVELS_A_SECOND times a second. */
  levels: Float32Array[];
  logo: CanvasImageSource | null;
  family: string;
  links: { website: string; telegram: string };
}

type Box = { x: number; y: number; w: number; h: number };
type Curve = (progress: number) => number;

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const mix = (from: number, to: number, share: number) => from + (to - from) * share;

/** The same curves as the site's own animations, written as CSS writes them. */
const bezier = (x1: number, y1: number, x2: number, y2: number): Curve => (progress) => {
  if (progress <= 0) return 0;
  if (progress >= 1) return 1;
  let low = 0;
  let high = 1;
  let t = progress;
  for (let i = 0; i < 18; i += 1) {
    t = (low + high) / 2;
    if (3 * x1 * t * (1 - t) ** 2 + 3 * x2 * t * t * (1 - t) + t ** 3 < progress) low = t;
    else high = t;
  }
  return 3 * y1 * t * (1 - t) ** 2 + 3 * y2 * t * t * (1 - t) + t ** 3;
};
const OUT = bezier(0.16, 1, 0.3, 1);
const COVER = bezier(0.7, 0, 0.3, 1);
const TURN = bezier(0.76, 0, 0.24, 1);
const POP = bezier(0.34, 1.4, 0.64, 1);
/** How far something that begins at `from` and lasts `length` is by now. */
const go = (now: number, from: number, length: number, curve: Curve = OUT) => curve((now - from) / length);

/** A scene begins to come in this long before its beat. */
export const EARLY = 0.35;
const ARRIVE = 0.85;

const STRETCHES = ["extra-condensed", "condensed", "semi-condensed", "normal", "semi-expanded", "expanded"] as const;
const WIDEST = STRETCHES.length - 1;
const NORMAL = 3;

/** The ministry's colours, from the logo. */
const PAINTS: Record<Tint, { background: string; text: string; accent: string }> = {
  blue: { background: "#1024d5", text: "#ffffff", accent: "#fab300" },
  gold: { background: "#fab300", text: "#0d102b", accent: "#1024d5" },
  sky: { background: "#bcd9fb", text: "#0d102b", accent: "#1024d5" },
  night: { background: "#0a0d24", text: "#ffffff", accent: "#fab300" },
};
const { blue: BLUE, gold: GOLD } = PAINTS;

type Lines = { size: number; lines: string[] };

/** Gives a function that draws the film at any second, in a frame of `W` by `H`. The canvas may be smaller than that. */
export function filmPainter(canvas: HTMLCanvasElement | OffscreenCanvas, W: number, H: number, parts: FilmParts) {
  const ctx = canvas.getContext("2d", { alpha: false }) as CanvasRenderingContext2D;
  const { film, plan, pictures, family } = parts;
  const wide = W > H;
  const tall = H / W > 1.6;
  const unit = wide ? H : W;
  const edge = unit * 0.056;
  // Instagram, TikTok and WhatsApp put their own buttons over the top and bottom of a full-screen video.
  const safe = { top: tall ? H * 0.105 : edge, bottom: tall ? H * 0.17 : edge };
  const full = coverScale(W, H);
  const frame: Box = { x: 0, y: 0, w: W, h: H };

  const sizes = new Map<string, number>();
  const fits = new Map<string, Lines>();

  const setFont = (size: number, weight: number, stretch: number, spacing: number) => {
    // Browsers without these two draw the normal width, and the text is still measured correctly.
    if ("fontStretch" in ctx) ctx.fontStretch = STRETCHES[stretch];
    if ("letterSpacing" in ctx) ctx.letterSpacing = `${(size * spacing).toFixed(2)}px`;
    ctx.font = `${weight} ${size}px ${family}`;
  };
  /** Width of a text at size 100. */
  const widthOf = (text: string, weight: number, stretch: number, spacing: number) => {
    const key = `${weight}|${stretch}|${spacing}|${text}`;
    let found = sizes.get(key);
    if (found === undefined) {
      setFont(100, weight, stretch, spacing);
      sizes.set(key, (found = ctx.measureText(text).width));
    }
    return found;
  };

  /** Breaks a text into lines as large as the box allows. */
  const fit = (text: string, w: number, h: number, largest: number, big: boolean): Lines => {
    const key = `${big}|${w.toFixed()}|${h.toFixed()}|${largest.toFixed()}|${text}`;
    const known = fits.get(key);
    if (known) return known;
    const [weight, stretch, spacing] = big ? BIG : SMALL;
    const lead = big ? BIG_LEAD : SMALL_LEAD;
    const width = (part: string, size: number) => (widthOf(part, weight, stretch, spacing) * size) / 100;
    let size = largest;
    let lines: string[] = [];
    for (; size > unit * 0.016; size *= 0.965) {
      lines = [];
      for (const paragraph of text.split("\n")) {
        let line = "";
        for (const word of paragraph.split(/\s+/).filter(Boolean)) {
          const longer = line ? `${line} ${word}` : word;
          if (line && width(longer, size) > w) {
            lines.push(line);
            line = word;
          } else line = longer;
        }
        if (line) lines.push(line);
      }
      if (lines.length * size * lead <= h && lines.every((line) => width(line, size) <= w)) break;
    }
    const found = { size, lines };
    fits.set(key, found);
    return found;
  };

  /** One line of massive type whose letters widen from narrow (0) to wide (1). */
  const stretched = (text: string, x: number, y: number, size: number, width: number, align: "left" | "right" | "center" = "left") => {
    const place = clamp(width) * WIDEST;
    const near = Math.round(place);
    const below = Math.min(WIDEST - 1, Math.floor(place));
    // Canvas type has six fixed widths. Drawing the nearest one a little wider or narrower makes the change smooth.
    const target = mix(widthOf(text, 800, below, BIG[2]), widthOf(text, 800, below + 1, BIG[2]), place - below);
    const own = widthOf(text, 800, near, BIG[2]);
    const drawn = (target * size) / 100;
    ctx.save();
    ctx.translate(align === "left" ? x : align === "right" ? x - drawn : x - drawn / 2, y);
    ctx.scale(own ? target / own : 1, 1);
    setFont(size, 800, near, BIG[2]);
    ctx.fillText(text, 0, 0);
    ctx.restore();
  };

  /** Lines whose words rise out of nothing one after the other, and leave the same way. */
  const reveal = ({ size, lines }: Lines, x: number, y: number, big: boolean, now: number, until = Infinity, colour?: (line: number, word: number, last: boolean) => string | null) => {
    if (now <= 0 || now > until + 0.6) return;
    const [weight, stretch, spacing] = big ? BIG : SMALL;
    const lead = size * (big ? BIG_LEAD : SMALL_LEAD);
    const ink = ctx.fillStyle;
    let n = 0;
    lines.forEach((line, row) => {
      const base = y + row * lead + size * 0.86;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - size, base - size * 0.95, W * 2, size * 1.24);
      ctx.clip();
      const words = line.split(" ");
      let before = "";
      words.forEach((word, i) => {
        const shift = 1.25 * (1 - go(now, n * 0.04, 0.7)) - 1.3 * go(now, until + n * 0.012, 0.35, COVER);
        if (Math.abs(shift) < 1.24) {
          const at = x + (widthOf(before, weight, stretch, spacing) * size) / 100;
          setFont(size, weight, stretch, spacing);
          ctx.fillStyle = colour?.(row, i, row === lines.length - 1 && i === words.length - 1) ?? ink;
          ctx.fillText(word, at, base + shift * size);
        }
        before += `${word} `;
        n += 1;
      });
      ctx.restore();
    });
    ctx.fillStyle = ink;
  };

  const flame = (x: number, y: number, scale: number) => new Path2D(flamePath(x, y, Math.max(0, scale)));

  /** Fills a box with a picture. `zoom` is 1 or more, and `pan` moves along the side that does not fit, from -1 to 1. */
  const picture = (photo: FilmPhoto | null, box: Box, zoom: number, pan = 0) => {
    const image = photo && pictures.get(photo.id);
    if (!image) {
      ctx.fillStyle = GOLD.background;
      ctx.fillRect(box.x, box.y, box.w, box.h);
      ctx.fillStyle = BLUE.background;
      ctx.fill(flame(box.x + box.w / 2, box.y + box.h / 2, (Math.min(box.h / 170, box.w / 100) * 0.7) * zoom));
      return;
    }
    const scale = Math.max(box.w / image.width, box.h / image.height) * zoom;
    const w = image.width * scale;
    const h = image.height * scale;
    const place = (room: number, size: number, focus: number) => clamp(room / 2 - focus * size + (pan * (size - room)) / 5, room - size, 0);
    ctx.drawImage(image, box.x + place(box.w, w, photo.focus.x), box.y + place(box.h, h, photo.focus.y), w, h);
  };

  const shade = (strength: number, from = 0.3) => {
    if (strength <= 0) return;
    const gradient = wide ? ctx.createLinearGradient(0, 0, W * 0.8, 0) : ctx.createLinearGradient(0, H, 0, H * from);
    gradient.addColorStop(0, `rgba(5,7,25,${0.86 * strength})`);
    gradient.addColorStop(0.55, `rgba(5,7,25,${0.55 * strength})`);
    gradient.addColorStop(1, "rgba(5,7,25,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);
  };

  /** Where the picture and the words go when they stand next to each other. */
  const halves = (share: number, wordsFirst: boolean) => {
    const area: Box = { x: edge, y: safe.top, w: W - edge * 2, h: H - safe.top - safe.bottom };
    if (wide) {
      const w = W * 0.45;
      return { words: { ...area, w }, media: { x: W * 0.53, y: edge, w: W * 0.47 - edge, h: H - edge * 2 } };
    }
    const wordsHeight = area.h * share;
    const gap = unit * 0.05;
    const media = { ...area, y: wordsFirst ? area.y + wordsHeight + gap : area.y, h: area.h - wordsHeight - gap };
    return { media, words: { ...area, y: wordsFirst ? area.y : area.y + area.h - wordsHeight, h: wordsHeight } };
  };

  /** The picture in one of the three looks. Gives the box for the words and the colours to write in. */
  const backdrop = (scene: Extract<Scene, { look: string }>, now: number, share: number, wordsFirst: boolean) => {
    const { photo, look } = scene;
    const colours = PAINTS[scene.tint];
    const length = scene.end - scene.start;
    const slow = clamp((now + EARLY) / (length + EARLY + ARRIVE));
    const turn = scene.start * 10 % 2 < 1 ? 1 : -1;
    const at = halves(share, wordsFirst && look === "card");
    if (look === "full") {
      picture(photo, frame, mix(1.16, 1.04, slow), mix(-1, 1, slow) * turn);
      if (share) shade(1);
      return { box: share ? halves(share, false).words : null, text: "#ffffff", accent: GOLD.background };
    }
    ctx.fillStyle = colours.background;
    ctx.fillRect(0, 0, W, H);
    const media = share ? at.media : { x: edge, y: safe.top, w: W - edge * 2, h: H - safe.top - safe.bottom };
    const enter = go(now, -0.15, 1.3);
    ctx.save();
    if (look === "card") {
      ctx.translate(media.x + media.w / 2, media.y + media.h / 2 + mix(H * 0.5, 0, enter));
      ctx.rotate((mix(12, 0, enter) * turn * Math.PI) / 180);
      ctx.translate(-media.w / 2, -media.h / 2);
      ctx.beginPath();
      ctx.roundRect(0, 0, media.w, media.h, unit * 0.042);
      ctx.clip();
      picture(photo, { x: 0, y: 0, w: media.w, h: media.h }, mix(1.18, 1.05, slow), mix(-0.8, 0.8, slow) * turn);
    } else {
      // The tips may reach past the box, so that the flame fills the frame.
      const size = Math.min((media.h * (wide ? 1.12 : 1.2)) / 170, (media.w * 0.9) / 100);
      const scale = size * mix(0.2, 1, enter) * (1 + 0.012 * Math.sin(now * 2));
      const x = media.x + media.w / 2;
      const y = media.y + media.h / 2 - (wide || !share ? 0 : Math.max(0, size * 85 - media.h / 2) * 0.9);
      ctx.fillStyle = colours.accent;
      ctx.fill(flame(x + unit * 0.035 * enter * turn, y, scale));
      ctx.clip(flame(x, y, scale));
      picture(photo, { x: x - 50 * scale, y: y - 85 * scale, w: 100 * scale, h: 170 * scale }, mix(1.2, 1.06, slow));
    }
    ctx.restore();
    return { box: share ? at.words : null, text: colours.text, accent: colours.accent };
  };

  /** Five small flames that move with the pastor's voice, and whose message it is. */
  const speaker = (clip: number, at: number, box: Box, text: string, accent: string) => {
    const { title, speaker: name } = plan.clips[clip];
    const levels = parts.levels[clip];
    const size = unit * 0.036;
    const y = box.y + box.h - size * 0.7;
    ctx.fillStyle = accent;
    for (let i = 0; i < 5; i += 1) {
      const level = levels?.[Math.floor((at - i * 0.05) * LEVELS_A_SECOND)] ?? 0;
      ctx.save();
      ctx.translate(box.x + unit * (0.011 + i * 0.023), y);
      ctx.scale(1, 0.35 + 0.85 * level * (1 - Math.abs(i - 2) * 0.13));
      ctx.fill(flame(0, 0, unit * 0.00033));
      ctx.restore();
    }
    ctx.fillStyle = text;
    const label = [name, title].filter(Boolean).join(", ");
    const left = box.x + unit * 0.14;
    const room = box.w - unit * 0.14;
    const width = (part: string) => (widthOf(part, 600, NORMAL, -0.005) * size) / 100;
    let shown = label;
    while (shown.length > 4 && width(shown === label ? label : `${shown}...`) > room) shown = shown.slice(0, -1).trimEnd();
    setFont(size, 600, NORMAL, -0.005);
    ctx.fillText(shown === label ? label : `${shown}...`, left, y + size * 0.35);
  };

  const voice = (scene: Extract<Scene, { kind: "voice" }>, now: number, time: number) => {
    const { box, text, accent } = backdrop(scene, now, wide ? 1 : tall ? 0.31 : 0.36, false);
    if (!box) return;
    const clip = plan.clips[scene.clip];
    const at = time - film.voices[scene.clip].start;
    speaker(scene.clip, at, box, text, accent);
    const room = { ...box, h: box.h - unit * 0.095 };
    ctx.fillStyle = text;
    const line = clip.lines.length ? lineAt(clip, at) : null;
    const words = line?.text ?? (clip.lines.length ? null : clip.title);
    if (!words) return;
    const lines = fit(words, room.w, room.h, unit * (clip.lines.length ? 0.088 : 0.12), !clip.lines.length);
    const height = lines.lines.length * lines.size * (clip.lines.length ? SMALL_LEAD : BIG_LEAD);
    const y = room.y + (wide ? (room.h - height) / 2 : room.h - height);
    reveal(lines, room.x, y, !clip.lines.length, line ? at - line.at + 0.12 : now, line ? line.until - line.at - 0.12 : Infinity);
  };

  const moment = (scene: Extract<Scene, { kind: "photo" }>, now: number) => {
    const { box, text } = backdrop(scene, now, scene.words ? (wide ? 1 : 0.34) : 0, true);
    if (!box) return;
    const lines = fit(scene.words, box.w, box.h, unit * 0.2, true);
    const height = lines.lines.length * lines.size * BIG_LEAD;
    const first = scene.look === "card" && !wide;
    ctx.fillStyle = text;
    const y = first ? box.y : box.y + (wide ? (box.h - height) / 2 : box.h - height);
    // One line is wide enough to grow, as the names in the Instagram video do.
    if (lines.lines.length === 1) {
      if (now > 0.05) stretched(lines.lines[0], box.x, y + lines.size * 0.86, lines.size, go(now, 0.05, 1.3));
    } else reveal(lines, box.x, y, true, now - 0.25);
  };

  const opening = (scene: Extract<Scene, { kind: "opening" }>, now: number) => {
    const { photo } = scene;
    ctx.fillStyle = BLUE.background;
    ctx.fillRect(0, 0, W, H);
    const enter = go(now, 0.05, 1.4);
    const open = clamp((now - 3.2) / 1.6);
    const away = COVER(clamp((now - 3.2) / 1.2));
    const small = wide ? (H * 0.74) / 170 : Math.min((H * (tall ? 0.46 : 0.56)) / 170, (W * 0.54) / 100);
    const middle = { x: W / 2, y: H * (tall ? 0.42 : wide ? 0.48 : 0.45) };
    ctx.save();
    ctx.clip(flame(middle.x, middle.y, small * enter * (1 + 0.015 * Math.sin(now * 2)) + (full - small) * open ** 3));
    picture(photo, frame, mix(1.22, 1.03, clamp(now / (scene.end - scene.start + 1))));
    if (photo && scene.title) shade(go(now, 4, 0.8));
    ctx.restore();

    ctx.fillStyle = "#ffffff";
    if (away < 1 && now > 0.02) {
      const size = unit * (wide ? 0.21 : 0.19);
      const top = middle.y - small * 85;
      const bottom = middle.y + small * 85;
      stretched("Young", edge - away * W * 0.9, wide ? H * 0.33 : top + size * 0.62, size, enter);
      stretched("Builders", W - edge + away * W, wide ? H * 0.82 : bottom - size * 0.05, size, enter, "right");
      const name = fit(wide ? "Young Builders Foundation International" : "Young Builders Foundation\nInternational", W - edge * 2, H, unit * 0.05, false);
      reveal(name, edge, wide ? H - edge - name.size * 1.2 : Math.min(bottom + size * 0.3, H - safe.bottom - name.size * 2.4), false, now - 1.2, 1.9);
    }
    if (now > 4.2) {
      const bare = !photo;
      ctx.fillStyle = bare ? GOLD.text : "#ffffff";
      const width = wide ? W * 0.62 : W - edge * 2;
      const small2 = scene.subtitle ? fit(scene.subtitle, width, unit * 0.16, unit * 0.052, false) : null;
      const below = small2 ? small2.lines.length * small2.size * SMALL_LEAD + unit * 0.03 : 0;
      if (!scene.title) return;
      const words = fit(scene.title, width, (H - safe.top - safe.bottom) * 0.5, unit * 0.15, true);
      const y = H - safe.bottom - below - words.lines.length * words.size * BIG_LEAD;
      if (bare) {
        ctx.save();
        ctx.fillStyle = GOLD.background;
        ctx.globalAlpha = go(now, 4.2, 0.6);
        ctx.fillRect(0, y - unit * 0.05, W, H);
        ctx.restore();
      }
      reveal(words, edge, y, true, now - 4.35);
      if (small2) reveal(small2, edge, H - safe.bottom - small2.lines.length * small2.size * SMALL_LEAD, false, now - 4.9);
    }
  };

  const ending = (scene: Extract<Scene, { kind: "ending" }>, now: number) => {
    ctx.fillStyle = BLUE.background;
    ctx.fillRect(0, 0, W, H);
    const enter = go(now, 0.15, 1.4);
    const scale = (wide ? (H * 0.86) / 170 : ((H - safe.top - safe.bottom) * (tall ? 0.52 : 0.5)) / 170) * enter;
    const x = wide ? W * 0.76 : W * 0.56;
    const y = wide ? H / 2 : safe.top + (H - safe.top - safe.bottom) * (tall ? 0.26 : 0.25);
    ctx.save();
    ctx.clip(flame(x, y, scale * (1 + 0.012 * Math.sin(now * 2))));
    picture(scene.photo, { x: x - 50 * scale, y: y - 85 * scale, w: 100 * scale, h: 170 * scale }, mix(1.2, 1.06, clamp(now / 7)));
    ctx.restore();

    if (parts.logo) {
      const size = unit * 0.125 * Math.max(0, go(now, 0.7, 0.6, POP));
      const middle = edge + unit * 0.0625;
      const top = safe.top + unit * 0.0625;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(middle - size / 2, top - size / 2, size, size, size * 0.22);
      ctx.clip();
      ctx.drawImage(parts.logo, middle - size / 2, top - size / 2, size, size);
      ctx.restore();
    }

    const pill = { size: unit * 0.05, h: unit * 0.108 };
    const handle = unit * 0.038;
    const base = H - safe.bottom - (wide ? H * 0.1 : 0);
    const pillY = base - handle * 1.9 - pill.h;
    const width = wide ? W * 0.52 : W - edge * 2;
    const words = fit(scene.words, width, wide ? H * 0.42 : H - safe.top - safe.bottom - (y - safe.top) - scale * 85 - handle * 1.9 - pill.h - unit * 0.05, unit * 0.17, true);
    ctx.fillStyle = "#ffffff";
    reveal(words, edge, pillY - unit * 0.035 - words.lines.length * words.size * BIG_LEAD, true, now - 0.5, Infinity, (_, __, last) => (last ? GOLD.background : null));

    const pop = go(now, 1.5, 0.6, POP);
    const beat = (plan.bar / 4) * 2;
    const pulse = now > 2.4 ? 0.02 * Math.exp((-((now - 2.4) % beat)) * 5) : 0;
    const pillWidth = (widthOf(parts.links.website, 800, NORMAL, -0.02) * pill.size) / 100 + pill.h;
    burst(edge + pillWidth / 2, pillY + pill.h / 2, now - 1.6);
    if (pop > 0) {
      ctx.save();
      ctx.translate(edge, pillY + pill.h / 2);
      ctx.scale(pop + pulse, pop + pulse);
      ctx.fillStyle = GOLD.background;
      ctx.beginPath();
      ctx.roundRect(0, -pill.h / 2, pillWidth, pill.h, pill.h / 2);
      ctx.fill();
      ctx.fillStyle = GOLD.text;
      setFont(pill.size, 800, NORMAL, -0.02);
      ctx.fillText(parts.links.website, pill.h / 2, pill.size * 0.35);
      ctx.restore();
    }
    ctx.fillStyle = "#ffffff";
    reveal(fit(parts.links.telegram, width, handle * 2, handle, false), edge, base - handle * 1.1, false, now - 2);
  };

  /** Small flames that fly out from a point. */
  const burst = (x: number, y: number, now: number) => {
    if (now <= 0 || now > 1.9) return;
    for (let i = 0; i < 24; i += 1) {
      const chance = (n: number) => {
        const value = Math.sin(i * 127.1 + n * 311.7) * 43758.5;
        return value - Math.floor(value);
      };
      const angle = chance(2) * Math.PI * 2;
      const far = unit * (0.45 + chance(3) * 0.55) * (1 - Math.exp(-3 * now));
      const size = clamp(now / 0.25) * (1 - clamp((now - 1.1) / 0.8));
      ctx.save();
      ctx.translate(x + Math.cos(angle) * far, y + Math.sin(angle) * far + unit * 0.24 * now * now);
      ctx.rotate((chance(4) - 0.5) * 4 * now);
      ctx.fillStyle = i % 2 ? "#ffffff" : GOLD.background;
      ctx.fill(flame(0, 0, unit * (0.0003 + chance(1) * 0.0004) * size));
      ctx.restore();
    }
  };

  const drawScene = (scene: Scene, time: number) => {
    const now = time - scene.start;
    if (scene.kind === "opening") opening(scene, now);
    else if (scene.kind === "photo") moment(scene, now);
    else if (scene.kind === "voice") voice(scene, now, time);
    else ending(scene, now);
  };

  /** The name of the message fills the screen, then opens as a flame. The pastor begins to speak as it opens. */
  const chapter = (scene: Extract<Scene, { kind: "voice" }>, now: number, time: number) => {
    const colours = PAINTS[scene.tint === "blue" ? "night" : "blue"];
    const middle = { x: W / 2, y: H * 0.55 };
    const cover = COVER((now + EARLY - 0.08) / 0.6);
    if (cover < 1) {
      ctx.fillStyle = GOLD.background;
      ctx.fill(flame(middle.x, middle.y, full * COVER((now + EARLY) / 0.6)));
    }
    ctx.save();
    ctx.clip(flame(middle.x, middle.y, full * cover));
    ctx.fillStyle = colours.background;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = colours.text;
    const clip = plan.clips[scene.clip];
    const words = fit(clip.title, W - edge * 2, H * 0.42, unit * 0.17, true);
    const height = words.lines.length * words.size * BIG_LEAD;
    const y = (H - height) / 2;
    if (words.lines.length === 1) stretched(words.lines[0], edge, y + words.size * 0.86 + mix(H * 0.5, 0, go(now, -0.25, 0.8)), words.size, go(now, -0.2, 1));
    else reveal(words, edge, y, true, now + 0.25);
    if (clip.speaker) {
      ctx.fillStyle = colours.accent;
      reveal(fit(clip.speaker, W - edge * 2, H, unit * 0.055, false), edge, y + height + unit * 0.035, false, now - 0.1);
    }
    ctx.restore();
    const hole = TURN((now - CHAPTER) / 0.85);
    if (hole > 0) {
      ctx.save();
      ctx.clip(flame(W / 2, H / 2, full * hole));
      drawScene(scene, time);
      ctx.restore();
    }
  };

  return (time: number) => {
    const scale = canvas.width / W;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.textBaseline = "alphabetic";
    ctx.imageSmoothingQuality = "high";
    const { scenes } = film;
    const index = Math.max(0, scenes.findLastIndex((scene, i) => i === 0 || time >= scene.start - EARLY));
    const scene = scenes[index];
    const before = scenes[index - 1];
    const now = time - scene.start;
    const starts = scene.kind === "voice" && scene.entrance === "flame";
    if (!before || (!starts && now >= ARRIVE - EARLY) || (starts && now >= CHAPTER + 0.85)) return drawScene(scene, time);

    if (starts) {
      if (now < 0.6) drawScene(before, time);
      return chapter(scene, now, time);
    }
    if (scene.entrance === "flame") {
      drawScene(before, time);
      ctx.fillStyle = GOLD.background;
      ctx.fill(flame(W / 2, H * 0.6, full * COVER((now + EARLY) / (ARRIVE - 0.12))));
      ctx.save();
      ctx.clip(flame(W / 2, H * 0.6, full * COVER((now + EARLY - 0.12) / (ARRIVE - 0.12))));
      drawScene(scene, time);
      ctx.restore();
      return;
    }
    const side = scene.entrance === "side";
    const come = TURN((now + EARLY) / ARRIVE);
    const slide = (share: number, drawn: Scene) => {
      ctx.save();
      ctx.translate(side ? share * W : 0, side ? 0 : share * H);
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      ctx.clip();
      drawScene(drawn, time);
      ctx.restore();
    };
    slide(-0.3 * come, before);
    slide(1 - come, scene);
  };
}

/** Weight, width and letter spacing of the massive words, and of the lines that are read. */
const BIG = [800, WIDEST, -0.045] as const;
const SMALL = [700, NORMAL, -0.02] as const;
const BIG_LEAD = 0.98;
const SMALL_LEAD = 1.13;
/** How long the name of a message stays before the scene opens. */
const CHAPTER = 1.15;
