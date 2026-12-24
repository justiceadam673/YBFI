import files from "./fontFiles.json";
import type { Mood } from "./colours";

/** The typefaces in public/studio/fonts, grouped the way people look for them. */
export const FONT_GROUPS = [
  { label: "Strong", fonts: ["Anton", "Bebas Neue", "Archivo Black", "League Spartan", "Oswald", "Big Shoulders Display", "Fjalla One", "Alfa Slab One", "Bowlby One", "Dela Gothic One", "Russo One", "Passion One", "Teko", "Saira Extra Condensed", "Barlow Condensed", "Unbounded", "Rubik Mono One"] },
  { label: "Clean", fonts: ["Archivo", "Montserrat", "Poppins", "Outfit", "Sora", "Manrope", "DM Sans", "Raleway", "Jost", "Josefin Sans", "Urbanist", "Figtree", "Space Grotesk", "Bricolage Grotesque", "Syne"] },
  { label: "Elegant", fonts: ["Playfair Display", "Cormorant Garamond", "DM Serif Display", "Cinzel", "Cinzel Decorative", "Bodoni Moda", "Abril Fatface", "Fraunces", "Lora", "EB Garamond", "Libre Baskerville", "Prata", "Marcellus", "Yeseva One", "Gloock", "Instrument Serif", "Young Serif", "Rozha One", "Italiana", "Forum", "Limelight", "Poiret One"] },
  { label: "Handwriting", fonts: ["Great Vibes", "Dancing Script", "Pacifico", "Allura", "Alex Brush", "Parisienne", "Sacramento", "Satisfy", "Lobster", "Kaushan Script", "Yellowtail", "Pinyon Script", "Tangerine", "Caveat", "Mr Dafoe", "Playball", "Berkshire Swash", "Permanent Marker", "Rock Salt", "Shadows Into Light", "Covered By Your Grace", "Amatic SC", "Gochi Hand", "Homemade Apple", "Nothing You Could Do"] },
  { label: "Fun", fonts: ["Fredoka", "Baloo 2", "Lilita One", "Titan One", "Luckiest Guy", "Chewy", "Bangers", "Bungee", "Bungee Shade", "Righteous", "Monoton", "Orbitron", "Audiowide", "Special Elite", "Rye", "Pirata One", "Mountains of Christmas", "Emilys Candy", "Fascinate Inline", "Rampart One"] },
] as const;

const WEIGHTS = files as Record<string, number[]>;
export const FONTS = Object.keys(WEIGHTS);
export const weightsOf = (font: string) => WEIGHTS[font] ?? [400];
/** The weight closest to the one asked for that the typeface has. */
export const nearestWeight = (font: string, weight: number) => weightsOf(font).reduce((best, item) => (Math.abs(item - weight) < Math.abs(best - weight) ? item : best));

/** Named apart from the site's own Archivo. The site's font fills in letters a typeface doesn't have. */
export const cssFamily = (font: string) => `"Studio ${font}", "Studio Archivo", system-ui, sans-serif`;

let registered = false;
/** Tells the browser where the typefaces are. It fetches each one only when something is written in it. */
export function registerFonts() {
  if (registered) return;
  registered = true;
  for (const font of FONTS)
    for (const weight of weightsOf(font)) {
      const url = `/studio/fonts/${font.toLowerCase().replaceAll(" ", "-")}-${weight}.woff2`;
      document.fonts.add(new FontFace(`Studio ${font}`, `url(${url})`, { weight: String(weight), display: "swap" }));
    }
}

/** A canvas draws with a stand-in unless the typeface has arrived. One that can't be fetched must not stop the design. */
export async function loadFonts(wanted: { font: string; weight: number }[]) {
  registerFonts();
  const names = new Set(wanted.map(({ font, weight }) => `${nearestWeight(font, weight)} 40px "Studio ${font}"`));
  await Promise.allSettled([...names].map((name) => document.fonts.load(name)));
}

interface Voice {
  font: string;
  weight: number;
  caps?: boolean;
  spacing?: number;
  leading?: number;
}
export interface FontPair {
  moods: Mood[];
  /** Large words, small words, and a handwritten or contrasting voice for short lines. */
  display: Voice;
  body: Voice;
  script: Voice;
}

const pair = (moods: string, display: string, weight: number, body: string, script: string, more: Partial<Voice> = {}): FontPair => ({
  moods: moods.split(" ") as Mood[],
  display: { font: display, weight, ...more },
  body: { font: body, weight: 400 },
  script: { font: script, weight: 400 },
});
const CAPS = { caps: true, leading: 1.02 };

/** Designs keep the place of their fonts in this list, so add new ones at the end. */
export const FONT_PAIRS: FontPair[] = [
  pair("bold modern", "Archivo", 900, "Archivo", "Permanent Marker", { spacing: -0.03, leading: 1 }),
  pair("bold", "Anton", 400, "Barlow Condensed", "Mr Dafoe", CAPS),
  pair("bold modern", "Bebas Neue", 400, "Montserrat", "Yellowtail", { leading: 0.94 }),
  pair("bold modern", "League Spartan", 900, "League Spartan", "Sacramento", { spacing: -0.04, leading: 0.92 }),
  pair("bold", "Oswald", 700, "Oswald", "Kaushan Script", CAPS),
  pair("bold modern", "Big Shoulders Display", 900, "Barlow Condensed", "Rock Salt", { caps: true, leading: 0.94 }),
  pair("bold playful", "Alfa Slab One", 400, "Poppins", "Pacifico", { leading: 1.05 }),
  pair("bold playful", "Dela Gothic One", 400, "Outfit", "Caveat", { leading: 1.05 }),
  pair("bold modern", "Unbounded", 900, "Manrope", "Caveat", { spacing: -0.03, leading: 1.06 }),
  pair("bold", "Archivo Black", 400, "Archivo", "Covered By Your Grace", { caps: true, spacing: -0.02, leading: 1.02 }),
  pair("bold modern", "Fjalla One", 400, "Figtree", "Homemade Apple", CAPS),
  pair("bold", "Teko", 700, "Barlow Condensed", "Kaushan Script", { caps: true, leading: 0.86 }),
  pair("modern", "Montserrat", 900, "Montserrat", "Allura", { spacing: -0.03, leading: 1.02 }),
  pair("modern calm", "Outfit", 700, "Outfit", "Nothing You Could Do", { spacing: -0.02, leading: 1.04 }),
  pair("modern", "Syne", 900, "DM Sans", "Homemade Apple", { spacing: -0.03, leading: 1.04 }),
  pair("modern", "Space Grotesk", 700, "Space Grotesk", "Shadows Into Light", { spacing: -0.04, leading: 1.02 }),
  pair("modern playful", "Bricolage Grotesque", 700, "Bricolage Grotesque", "Gochi Hand", { spacing: -0.03, leading: 1 }),
  pair("modern", "Sora", 700, "Sora", "Caveat", { spacing: -0.04, leading: 1.08 }),
  pair("modern calm", "Josefin Sans", 700, "Josefin Sans", "Sacramento", { caps: true, spacing: 0.03, leading: 1.08 }),
  pair("elegant", "Playfair Display", 700, "Montserrat", "Great Vibes", { leading: 1.08 }),
  pair("elegant modern", "DM Serif Display", 400, "DM Sans", "Allura", { leading: 1.06 }),
  pair("elegant", "Cinzel", 700, "Cormorant Garamond", "Pinyon Script", { leading: 1.12 }),
  pair("elegant festive", "Cinzel Decorative", 700, "Marcellus", "Great Vibes", { leading: 1.14 }),
  pair("elegant modern", "Bodoni Moda", 900, "Jost", "Parisienne", { leading: 1.06 }),
  pair("elegant bold", "Abril Fatface", 400, "Raleway", "Sacramento", { leading: 1.04 }),
  pair("elegant calm", "Cormorant Garamond", 700, "Cormorant Garamond", "Alex Brush", { leading: 1 }),
  pair("elegant calm", "Marcellus", 400, "Jost", "Pinyon Script", { leading: 1.1 }),
  pair("elegant bold", "Yeseva One", 400, "Josefin Sans", "Great Vibes", { leading: 1.06 }),
  pair("elegant modern", "Gloock", 400, "Figtree", "Homemade Apple", { leading: 1.06 }),
  pair("elegant modern", "Instrument Serif", 400, "Manrope", "Nothing You Could Do", { spacing: -0.02, leading: 1 }),
  pair("elegant calm", "Forum", 400, "Raleway", "Allura", { leading: 1.06 }),
  pair("elegant", "Prata", 400, "Lora", "Parisienne", { leading: 1.14 }),
  pair("calm modern", "Fraunces", 700, "Figtree", "Caveat", { spacing: -0.02, leading: 1.04 }),
  pair("calm elegant", "Young Serif", 400, "DM Sans", "Dancing Script", { leading: 1.08 }),
  pair("calm", "Lora", 700, "Lora", "Satisfy", { leading: 1.12 }),
  pair("elegant festive", "Limelight", 400, "Josefin Sans", "Allura", { leading: 1.08 }),
  pair("elegant festive calm", "Great Vibes", 400, "Cormorant Garamond", "Great Vibes", { leading: 1.05 }),
  pair("festive playful calm", "Dancing Script", 700, "Josefin Sans", "Dancing Script", { leading: 1.05 }),
  pair("playful festive", "Lobster", 400, "Poppins", "Pacifico", { leading: 1.06 }),
  pair("playful", "Pacifico", 400, "Baloo 2", "Pacifico", { leading: 1.25 }),
  pair("playful", "Fredoka", 700, "Fredoka", "Gochi Hand", { leading: 1.02 }),
  pair("playful bold", "Lilita One", 400, "Baloo 2", "Pacifico", { leading: 1.02 }),
  pair("playful bold", "Titan One", 400, "Poppins", "Chewy", { leading: 1.06 }),
  pair("playful bold", "Luckiest Guy", 400, "Fredoka", "Gochi Hand", { leading: 1.04 }),
  pair("playful bold", "Bungee", 400, "Outfit", "Permanent Marker", { leading: 1.02 }),
  pair("playful modern", "Righteous", 400, "Urbanist", "Satisfy", { leading: 1.06 }),
  pair("playful calm", "Amatic SC", 700, "Josefin Sans", "Amatic SC", { leading: 1 }),
  pair("festive playful", "Mountains of Christmas", 700, "Lora", "Mountains of Christmas", { leading: 1.05 }),
  pair("festive elegant", "Berkshire Swash", 400, "EB Garamond", "Tangerine", { leading: 1.08 }),
  pair("bold festive", "Rozha One", 400, "Jost", "Playball", { leading: 1.02 }),
];
