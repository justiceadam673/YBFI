import { mix, toHex } from "./colours";
import { newCanvas, sizeOf, type Pictures } from "./render";

const MOST_PIXELS = 2400;
const UNREADABLE = "This picture could not be opened. Please try a JPG or PNG.";

export const loadPicture = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(UNREADABLE));
    image.src = src;
  });

const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The picture could not be made. Please try again."))), type, quality));

/** Makes a chosen photo small enough to work with. See-through parts stay see-through. */
export async function preparePhoto(file: Blob): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const image = await loadPicture(url);
    const [width, height] = sizeOf(image);
    const shrink = Math.min(1, MOST_PIXELS / Math.max(width, height));
    const canvas = newCanvas(width * shrink, height * shrink);
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return file.type === "image/jpeg" ? toBlob(canvas, "image/jpeg", 0.92) : toBlob(canvas, "image/png");
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Makes a plain background see-through, starting from the edges, so the same colour inside the subject stays. */
export async function cutOut(picture: HTMLImageElement | HTMLCanvasElement, tolerance: number): Promise<Blob> {
  const [pw, ph] = sizeOf(picture);
  const shrink = Math.min(1, 1600 / Math.max(pw, ph));
  const canvas = newCanvas(pw * shrink, ph * shrink);
  const { width, height } = canvas;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(picture, 0, 0, width, height);
  const image = ctx.getImageData(0, 0, width, height);
  const { data } = image;
  const gone = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let [head, tail] = [0, 0];
  const far = (a: number, b: number) => Math.abs(data[a * 4] - data[b * 4]) + Math.abs(data[a * 4 + 1] - data[b * 4 + 1]) + Math.abs(data[a * 4 + 2] - data[b * 4 + 2]);
  const push = (at: number) => {
    if (gone[at]) return;
    gone[at] = 1;
    queue[tail++] = at;
  };
  for (let x = 0; x < width; x += 1) { push(x); push((height - 1) * width + x); }
  for (let y = 0; y < height; y += 1) { push(y * width); push(y * width + width - 1); }
  // Each step may differ a little from the one before, and not too much from the nearest corner.
  const corners = [0, width - 1, (height - 1) * width, height * width - 1];
  while (head < tail) {
    const at = queue[head++];
    const x = at % width;
    for (const next of [x > 0 ? at - 1 : -1, x < width - 1 ? at + 1 : -1, at - width, at + width]) {
      if (next < 0 || next >= gone.length || gone[next]) continue;
      if (far(at, next) < tolerance * 0.6 && corners.some((corner) => far(corner, next) < tolerance * 2.4)) push(next);
    }
  }
  for (let at = 0; at < gone.length; at += 1) {
    if (gone[at]) data[at * 4 + 3] = 0;
    // A softer rim, so the subject doesn't look cut with scissors.
    else if ((at % width && gone[at - 1]) || gone[at + 1] || gone[at - width] || gone[at + width]) data[at * 4 + 3] = 130;
  }
  ctx.putImageData(image, 0, 0);
  return toBlob(canvas, "image/png");
}

/** Dark, main, accent, second and light colours taken from a photo. */
export function coloursFrom(picture: HTMLImageElement | HTMLCanvasElement): string[] {
  const canvas = newCanvas(64, 64);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(picture, 0, 0, 64, 64);
  const { data } = ctx.getImageData(0, 0, 64, 64);
  const boxes = new Map<number, { sum: number[]; count: number }>();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200) continue;
    const key = ((data[i] >> 5) << 6) | ((data[i + 1] >> 5) << 3) | (data[i + 2] >> 5);
    const box = boxes.get(key) ?? { sum: [0, 0, 0], count: 0 };
    for (let part = 0; part < 3; part += 1) box.sum[part] += data[i + part];
    box.count += 1;
    boxes.set(key, box);
  }
  const found = [...boxes.values()].map(({ sum, count }) => {
    const parts = sum.map((value) => value / count);
    const [high, low] = [Math.max(...parts), Math.min(...parts)];
    return { parts, count, strength: (high - low) * Math.sqrt(count), hue: Math.atan2(Math.sqrt(3) * (parts[1] - parts[2]), 2 * parts[0] - parts[1] - parts[2]) };
  }).sort((a, b) => b.strength - a.strength);
  const [main] = found;
  if (!main) return ["#0a0d24", "#1023d5", "#fab300", "#bbd7fb", "#ffffff"];
  const away = (hue: number, other: number) => { const gap = Math.abs(hue - other) % (Math.PI * 2); return Math.min(gap, Math.PI * 2 - gap); };
  const accent = found.find((item) => away(item.hue, main.hue) > 0.9) ?? { ...main, parts: [...main.parts].reverse() };
  const [a, b] = [toHex(main.parts), toHex(accent.parts)];
  return [mix(a, "#07070f", 0.78), a, mix(b, "#ffffff", 0.12), mix(a, "#ffffff", 0.55), mix(a, "#ffffff", 0.93)];
}

export type { Pictures };
