/*
 * Downloads the design studio's typefaces into public/studio/fonts, so members' browsers never call Google.
 * To add one, write its name below, run `node scripts/studio-fonts.mjs`, and add it to a group in
 * src/lib/design/fonts.ts. All of them are free to use, also in print (Open Font License or Apache 2.0).
 */
import { mkdir, writeFile } from "node:fs/promises";

const FAMILIES = `
Anton|Bebas Neue|Oswald|League Spartan|Archivo Black|Montserrat|Poppins|Syne|Unbounded|Big Shoulders Display|Bowlby One|Alfa Slab One|Titan One|Bungee|Righteous|Russo One|Dela Gothic One|Passion One|Lilita One|Rubik Mono One|Fjalla One|Teko|Saira Extra Condensed|Barlow Condensed|Bricolage Grotesque|Space Grotesk|Outfit|Sora|Manrope|DM Sans|Raleway|Jost|Josefin Sans|Urbanist|Figtree|Archivo
Playfair Display|Cormorant Garamond|DM Serif Display|Abril Fatface|Cinzel|Cinzel Decorative|Bodoni Moda|Fraunces|Lora|EB Garamond|Libre Baskerville|Prata|Marcellus|Yeseva One|Gloock|Instrument Serif|Young Serif|Limelight|Poiret One|Rozha One|Italiana|Forum
Great Vibes|Dancing Script|Pacifico|Allura|Alex Brush|Parisienne|Sacramento|Satisfy|Lobster|Kaushan Script|Yellowtail|Pinyon Script|Tangerine|Caveat|Mr Dafoe|Playball|Berkshire Swash|Permanent Marker|Rock Salt|Shadows Into Light|Covered By Your Grace|Amatic SC|Gochi Hand|Homemade Apple|Nothing You Could Do
Monoton|Pirata One|Special Elite|Fredoka|Chewy|Baloo 2|Luckiest Guy|Bangers|Orbitron|Audiowide|Mountains of Christmas|Emilys Candy|Rye|Bungee Shade|Fascinate Inline|Rampart One
`.trim().split(/[|\n]/);

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, index) => String.fromCodePoint(from + index)).join("");
// English and the letters of Yoruba, Igbo and Hausa, with the naira sign and the punctuation of good typesetting.
const LETTERS = `${range(0x20, 0x7e)}${range(0xc0, 0xff)}ẸẹỊịỌọỤụṢṣṄṅḾḿŃńǸǹƁɓƊɗƘƙƳƴĀāĒēĪīŌōŪū\u0300\u0301\u0302\u0304\u0323₦£€©®™°·•×–—‘’“”…«»¡¿§`;
/** Google leaves out the weights a typeface doesn't have. Three are enough, and keep the files small. */
const WEIGHTS = "400;700;900";
const FOLDER = new URL("../public/studio/fonts/", import.meta.url);

const LIST = new URL("../src/lib/design/fontFiles.json", import.meta.url);

const slug = (family) => family.toLowerCase().replaceAll(" ", "-");
// The browser name decides the file type: this one gets woff2.
const BROWSER = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36";

async function save(family) {
  const query = `family=${family.replaceAll(" ", "+")}:wght@${WEIGHTS}&text=${encodeURIComponent(LETTERS)}`;
  const response = await fetch(`https://fonts.googleapis.com/css2?${query}`, { headers: { "User-Agent": BROWSER } });
  if (!response.ok) throw new Error(`${family}: ${response.status}`);
  const faces = [...(await response.text()).matchAll(/font-weight: (\d+);[^}]*?url\(([^)]+)\)/g)];
  for (const [, weight, url] of faces) await writeFile(new URL(`${slug(family)}-${weight}.woff2`, FOLDER), Buffer.from(await (await fetch(url)).arrayBuffer()));
  return [family, faces.map(([, weight]) => Number(weight))];
}

await mkdir(FOLDER, { recursive: true });
const saved = [];
for (let index = 0; index < FAMILIES.length; index += 12) saved.push(...(await Promise.all(FAMILIES.slice(index, index + 12).map(save))));
await writeFile(LIST, `{\n${saved.map(([family, weights]) => `  ${JSON.stringify(family)}: ${JSON.stringify(weights)}`).join(",\n")}\n}\n`);
console.log(`${saved.length} typefaces saved.`);
