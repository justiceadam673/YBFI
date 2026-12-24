import type { MetalKey, Paint } from "./types";

export type Mood = "bold" | "elegant" | "playful" | "modern" | "festive" | "calm";

export const rgb = (hex: string) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16)) as [number, number, number];
export const toHex = (parts: number[]) => `#${parts.map((part) => Math.round(Math.min(255, Math.max(0, part))).toString(16).padStart(2, "0")).join("")}`;
export const mix = (from: string, to: string, share: number) => {
  const [a, b] = [rgb(from), rgb(to)];
  return toHex(a.map((part, index) => part + (b[index] - part) * share));
};
/** The same colour, see-through. */
export const fade = (hex: string, opacity: number) => `${hex.slice(0, 7)}${Math.round(opacity * 255).toString(16).padStart(2, "0")}`;

const luminance = (hex: string) => {
  const [r, g, b] = rgb(hex).map((part) => (part / 255 <= 0.03928 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** 1 is no contrast and 21 is black on white. Words need about 4.5, and large words 3. */
export const contrast = (a: string, b: string) => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};
export const isDark = (hex: string) => luminance(hex) < 0.2;
/** The first colour that can be read on the background, or else the one that comes closest. */
export const readable = (background: string, choices: string[], least = 4.5) =>
  choices.find((choice) => contrast(background, choice) >= least) ?? [...choices, "#ffffff", "#0b0b12"].sort((a, b) => contrast(background, b) - contrast(background, a))[0];

export interface Palette {
  name: string;
  moods: Mood[];
  /** Dark, main, accent, second and light. */
  colors: [string, string, string, string, string];
}

const palette = (name: string, moods: string, colors: string): Palette => ({
  name,
  moods: moods.split(" ") as Mood[],
  colors: colors.split(" ").map((color) => `#${color}`) as Palette["colors"],
});

/** Designs keep the place of their colours in this list, so add new ones at the end. */
export const PALETTES: Palette[] = [
  palette("YBFI blue", "bold modern", "0a0d24 1023d5 fab300 bbd7fb ffffff"),
  palette("Gold and night", "elegant festive", "0c0b14 1d1a2f d9a441 7a5c2e f8f1e1"),
  palette("Royal purple", "elegant bold", "1c0b33 4b1a8c f2b63c b48ae0 faf3ff"),
  palette("Emerald and gold", "elegant festive", "06231c 0c5a45 d8b25a 7fb69d f7f3e6"),
  palette("Burgundy", "elegant festive", "2a0710 7d1330 e2b48b c65a6d fbf1ea"),
  palette("Coral sunrise", "playful bold", "33110d f2553d ffc145 ff9b85 fff4ea"),
  palette("Peach and wine", "calm elegant", "3d0f22 9d2b4e f7a072 f9cbb0 fff5ee"),
  palette("Ocean", "modern calm", "04202e 0a6a8f f6c667 7cc6d6 f0fafb"),
  palette("Forest", "calm elegant", "10231a 2f5d43 e0a458 a3bf8f f6f3e7"),
  palette("Terracotta", "calm modern", "2f1a12 b5502f e9b872 d9927a fbf2e7"),
  palette("Christmas", "festive bold", "10261b a31621 e8b64c 1f6b45 fdf6ea"),
  palette("Christmas night", "festive elegant", "071528 12365f e9c46a 5f8fc0 f7f5ee"),
  palette("Candy", "playful bold", "2d0b3a e0358b ffd23f 7fd8f5 fff2fa"),
  palette("Mint and ink", "modern calm", "0d1f22 0f7d72 ff8a5b 9ee3cf f2fcf8"),
  palette("Lemonade", "playful modern", "26220a e8a800 ef4e3a ffe37a fffbe8"),
  palette("Sky", "calm modern", "0d1b3e 2f6fe0 ff9f1c a9cdf8 f4f9ff"),
  palette("Lavender", "calm elegant", "26203f 6d5bb0 f0a6ca c9bdf0 f8f6ff"),
  palette("Rose garden", "elegant calm", "3a1420 b84a68 d9a05b f0b9c4 fff5f5"),
  palette("Charcoal and lime", "modern bold", "121512 2c332c c6f135 7b8a78 f5f8ee"),
  palette("Black and red", "bold modern", "0b0b0c 1f1f23 ff2e2e 8b8b93 ffffff"),
  palette("Orange and navy", "bold modern", "0b1530 173a7a ff7a1a 9db8e8 fff8f1"),
  palette("Teal and rust", "modern calm", "0a2a2f 14656b d5582a 8fc1b5 f7f2e8"),
  palette("Plum and gold", "elegant festive", "230b24 632b61 e5ad46 b985b2 fbf3f7"),
  palette("Sand", "calm elegant", "2c241b 8a6f4e c98f3d d9c4a0 fbf7ef"),
  palette("Olive", "calm modern", "20230f 6a7230 dd8b34 b9bf83 f9f7ea"),
  palette("Electric", "bold modern", "0d0630 4a14ff 00f0c8 a48bff f6f3ff"),
  palette("Fire", "bold playful", "240602 c81d05 ffab00 ff6b2c fff3e2"),
  palette("Berry", "playful elegant", "2b0922 92125e ffb703 e985bb fff1f8"),
  palette("Cocoa", "calm elegant", "24130c 6b3e26 d99a5b c4a082 faf3ec"),
  palette("Dusty blue", "calm elegant", "1a2738 4b6c91 d8a48f b3c8dd f6f8fb"),
  palette("Sage wedding", "elegant calm", "24302a 6f8a78 c8a165 c4d3c4 fafaf4"),
  palette("Blush wedding", "elegant calm", "3b2a2a b8837b c49a4a ebcfc7 fffaf6"),
  palette("Navy and blush", "elegant modern", "0f1b33 26406e eba7a0 b8c4db fdf6f3"),
  palette("Ankara", "playful bold", "1b0f2e 0f4ea8 f7b500 e23d28 fff6df"),
  palette("Kente", "bold festive", "101010 0a7a3b f6b21b c8201f fff8e6"),
  palette("Adire", "calm bold", "0c1440 24389a e7edff 7e92e0 f4f6ff"),
  palette("Nigeria green", "bold modern", "04261a 008751 f4c542 8fd1b4 ffffff"),
  palette("Clay pot", "calm bold", "301008 9c3f1c f0b35d d57c4e fdf1e3"),
  palette("Tropical", "playful bold", "05302e 00897b ff5a7a ffd54f f2fffb"),
  palette("Sunset", "playful bold", "2b0a3d 8e2a8c ff7b54 ffb26b fff2ea"),
  palette("Bubblegum", "playful modern", "2a1540 7b4dff ff7ac6 a8e6ff fdf4ff"),
  palette("Citrus", "playful modern", "143109 3f8f1f ff9505 c9e265 fbffef"),
  palette("Steel", "modern calm", "14181d 47566a f2a541 aab7c6 f5f7f9"),
  palette("Mono", "modern elegant", "0f0f10 3a3a3d b9975b a5a5a8 fafafa"),
  palette("Paper and ink", "modern calm", "15151a 2f2f45 d1495b b9b7ad f5f1e6"),
  palette("Turquoise", "playful modern", "06262b 0c97a5 ffce3a 9be7e4 f1fdfd"),
  palette("Raspberry", "bold elegant", "2d0614 c2184b ffc3a0 f27a9b fff4f2"),
  palette("Midnight violet", "modern bold", "0d0a21 2c1f73 ff5fa2 8c7bf0 f5f3ff"),
  palette("Copper", "elegant modern", "1c1412 5a2f23 c9794a a88a7c f9f2ec"),
  palette("Glory", "elegant bold", "1a0f05 7a3f08 ffc53d e9973a fff8e5"),
  palette("Dove", "calm modern", "232a33 7288a3 e5b567 cfdae6 fbfcfd"),
  palette("Lilac and lime", "playful modern", "221536 8a5bd6 c8e94a d9c3f7 faf7ff"),
  palette("Tomato", "bold playful", "2a0c08 e63922 2a9d8f f7b29d fff6f0"),
  palette("Pine and peach", "calm playful", "0c2b26 1e6658 ffa987 a2ccb6 fff8f2"),
  palette("Winter", "festive calm", "0c2233 2b6b93 e4572e b4d8e7 f7fcff"),
  palette("Holly", "festive elegant", "0c1f14 17573a d64545 9cc5a1 fbfaf0"),
  palette("Champagne", "festive elegant", "231a10 5b4526 dfc07a b89b6a fdfaf1"),
  palette("New year", "festive bold", "05060f 151a45 ffd166 7c83d6 fffaf0"),
  palette("Easter", "festive playful", "2b1c4a 7a56c9 ffc94d b9e6b0 fffdf3"),
  palette("Harvest", "festive calm", "2b1604 a8480f f1b434 8a8f3a fdf5e3"),
];

/** How a design uses its palette. */
export interface Scheme {
  bg: string;
  /** Words on the background. */
  ink: string;
  accent: string;
  second: string;
  /** A panel that stands out from the background, and the words on it. */
  panel: string;
  panelInk: string;
  /** A softer shade of the background, for quiet patterns. */
  quiet: string;
  onAccent: string;
  dark: string;
  light: string;
  all: string[];
}

export const SCHEMES = 4;
export function schemeOf(colors: readonly string[], scheme: number): Scheme {
  const [dark, main, accent, second, light] = colors;
  const bg = [main, light, dark, accent][scheme % SCHEMES];
  const inks = isDark(bg) || contrast(bg, light) > contrast(bg, dark) ? [light, "#ffffff", dark] : [dark, "#0b0b12", light];
  const ink = readable(bg, inks);
  // The accent has to be seen on this background, so it changes places with another colour when it can't.
  const strong = readable(bg, [accent, main, second, light, dark].filter((color) => color !== bg), 2.6);
  const panel = [light, main, main, dark][scheme % SCHEMES];
  return {
    bg, ink, accent: strong,
    second: readable(bg, [second, accent, main, light].filter((color) => color !== bg && color !== strong), 1.35),
    panel, panelInk: readable(panel, [dark, light]),
    quiet: mix(bg, ink, 0.09),
    onAccent: readable(strong, [dark, light]),
    dark, light, all: [...colors],
  };
}

export const METALS: Record<MetalKey, { label: string; stops: string[] }> = {
  gold: { label: "Gold", stops: ["#8a5a14", "#f6dd8b", "#c8922c", "#fff3c0", "#b57a1c", "#f3d27a", "#8f5f17"] },
  rose: { label: "Rose gold", stops: ["#8f4a3e", "#f7cfc0", "#c67f6d", "#ffe9e0", "#b36a5a", "#f1beae", "#8f4a3e"] },
  silver: { label: "Silver", stops: ["#6c737c", "#eef2f6", "#a2abb5", "#ffffff", "#87909a", "#dfe5ea", "#6c737c"] },
  bronze: { label: "Bronze", stops: ["#4f2c12", "#d9a066", "#8c5426", "#f0c79a", "#7a4519", "#cf935a", "#4f2c12"] },
};

/** One colour that stands for the paint, for picking readable words and small previews. */
export const mainColour = (paint: Paint) =>
  paint.type === "solid" ? paint.color : paint.type === "gradient" ? mix(paint.colors[0], paint.colors.at(-1)!, 0.5) : paint.type === "foil" ? METALS[paint.metal].stops[2] : paint.base;
