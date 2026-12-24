import { FLAME_PATH } from "@/lib/flame";

/** Every shape is drawn in a 100 by 100 box and stretched to its element. */
interface Shape {
  label: string;
  group: "Basic" | "Frames" | "Badges" | "Nature" | "Faith" | "Celebration";
  d: string;
  /** Width divided by height when it is first added. */
  ratio?: number;
  /** Drawn as a line of this thickness instead of being filled. */
  line?: number;
}

const n = (value: number) => Math.round(value * 100) / 100;
const TAU = Math.PI * 2;
const points = (list: [number, number][]) => `M${list.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`;
const circle = (x: number, y: number, r: number, back = false) => `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 ${back ? 0 : 1} ${n(r * 2)} 0a${n(r)} ${n(r)} 0 1 ${back ? 0 : 1} ${n(-r * 2)} 0Z`;
const rect = (x: number, y: number, w: number, h: number) => `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`;
/** The same rectangle drawn the other way round, which cuts a hole. */
const hole = (x: number, y: number, w: number, h: number) => `M${n(x)} ${n(y)}v${n(h)}h${n(w)}v${n(-h)}Z`;
const starry = (count: number, inner: number, turn = 0) =>
  points(Array.from({ length: count * 2 }, (_, i) => { const r = i % 2 ? 50 * inner : 50; const a = (i / count) * Math.PI - Math.PI / 2 + turn; return [50 + Math.cos(a) * r, 50 + Math.sin(a) * r]; }));
/** A soft wavy edge all the way round. */
const flower = (count: number, depth: number) => {
  const at = (i: number, r: number) => { const a = (i / count) * TAU - Math.PI / 2; return `${n(50 + Math.cos(a) * r)} ${n(50 + Math.sin(a) * r)}`; };
  return `M${at(-0.5, 50 - depth)}${Array.from({ length: count }, (_, i) => `Q${at(i, 50 + depth)} ${at(i + 0.5, 50 - depth)}`).join("")}Z`;
};
/** A leaf that starts at (x, y) and points along the angle. */
const leaf = (x: number, y: number, length: number, width: number, angle: number) => {
  const p = (along: number, side: number) => `${n(x + Math.cos(angle) * along - Math.sin(angle) * side)} ${n(y + Math.sin(angle) * along + Math.cos(angle) * side)}`;
  return `M${p(0, 0)}Q${p(length * 0.4, -width)} ${p(length, 0)}Q${p(length * 0.4, width)} ${p(0, 0)}Z`;
};
/** Leaves on both sides of a curve, with a thin stem. `curve` gives a point and a direction from 0 to 1. */
const garland = (curve: (t: number) => [number, number], count: number, length: number, width: number, berries = false, from = 0) => {
  const parts: string[] = [];
  const stem: [number, number][] = [];
  const back: [number, number][] = [];
  for (let i = 0; i <= 40; i += 1) {
    const [x, y] = curve(i / 40);
    const [a, b] = curve(Math.min(1, i / 40 + 0.01));
    const [c, d] = curve(Math.max(0, i / 40 - 0.01));
    const turn = Math.atan2(b - d, a - c);
    stem.push([x - Math.sin(turn) * 0.28, y + Math.cos(turn) * 0.28]);
    back.unshift([x + Math.sin(turn) * 0.28, y - Math.cos(turn) * 0.28]);
  }
  parts.push(points([...stem, ...back]));
  for (let i = 0; i < count; i += 1) {
    const t = from + ((i + 0.3) / count) * (1 - from);
    const [x, y] = curve(t);
    const [a, b] = curve(Math.min(1, t + 0.01));
    const turn = Math.atan2(b - y, a - x);
    const shrink = 1 - t * 0.35;
    for (const side of [-1, 1]) parts.push(leaf(x, y, length * shrink * (i % 2 ? 1 : 0.82), width * shrink, turn + side * 0.85));
    if (berries && i % 2) for (const side of [-1, 1]) parts.push(circle(x + Math.cos(turn + side * 1.5) * length * 0.62, y + Math.sin(turn + side * 1.5) * length * 0.62, 1.05));
  }
  const [x, y] = curve(1);
  const [a, b] = curve(0.98);
  parts.push(leaf(x, y, length * 0.7, width * 0.7, Math.atan2(y - b, x - a)));
  return parts.join("");
};
const ringCurve = (r: number, from: number, to: number) => (t: number): [number, number] => [50 + Math.cos(from + (to - from) * t) * r, 50 + Math.sin(from + (to - from) * t) * r];

const wreath = garland(ringCurve(40, Math.PI / 2 + 0.12, Math.PI * 1.44), 13, 10, 3.4) + garland(ringCurve(40, Math.PI / 2 - 0.12, -Math.PI * 0.44), 13, 10, 3.4);
const fullWreath = garland(ringCurve(40, 0, Math.PI), 13, 10, 3.2, true) + garland(ringCurve(40, Math.PI, TAU), 13, 10, 3.2, true);
const cornerCurve = (t: number): [number, number] => [4 + t * 92, 4 + (1 - Math.cos(t * 1.4)) * 9];
const cornerSide = (t: number): [number, number] => [cornerCurve(t)[1], cornerCurve(t)[0]];
const corner = garland(cornerCurve, 8, 15, 4.6, true) + garland(cornerSide, 8, 15, 4.6, true) + garland((t) => [6 + t * 40, 6 + t * 42], 4, 15, 5);
const bloom = (x: number, y: number, r: number) => Array.from({ length: 7 }, (_, i) => leaf(x, y, r, r * 0.46, (i / 7) * TAU)).join("") + circle(x, y, r * 0.2, true);
const flowerCorner = bloom(18, 18, 18) + bloom(42, 12, 11) + bloom(12, 43, 11) + garland((t) => [46 + t * 48, 12 + Math.sin(t * 2.4) * 5], 5, 11, 3.6) + garland((t) => [12 + Math.sin(t * 2.4) * 5, 46 + t * 48], 5, 11, 3.6) + leaf(30, 30, 22, 6, 0.5) + leaf(30, 30, 22, 6, 1.07) + leaf(32, 32, 26, 6, 0.785);

/** The logo's flame is 170 high, so every second number, the height, is made smaller. */
let place = 0;
const squareFlame = FLAME_PATH.replace(/[\d.]+/g, (value) => (place++ % 2 ? String(n(Number(value) / 1.7)) : value));

const ribbonEnd = (x: number, dir: number) => points([[x, 30], [x + dir * 18, 30], [x + dir * 18, 88], [x, 88], [x + dir * 8, 59]]);
const candle = "M44 44h12v52h-12Z" + "M50 6C57 17 60 23 60 29C60 35 56 40 50 40C44 40 40 35 40 29C40 23 43 17 50 6Z";
const dove = "M97 25C91 21 87 22 83 24C80 17 72 15 66 19C61 22 59 28 58 33C48 27 36 14 31 3C25 14 27 28 34 38C23 36 11 30 3 22C4 38 15 50 30 54C22 59 13 62 5 61C15 72 32 76 46 71C43 78 38 85 33 90C42 91 51 87 57 80C61 76 63 71 67 66C78 61 86 50 87 38C87 34 89 30 97 25Z";
const crown = "M8 78L2 26L28 48L50 12L72 48L98 26L92 78Z" + rect(8, 82, 84, 10) + circle(2, 22, 0.01) + circle(50, 9, 5) + circle(5, 22, 5) + circle(95, 22, 5);
const balloon = "M50 2C70 2 84 17 84 37C84 57 68 72 54 75L57 81H43L46 75C32 72 16 57 16 37C16 17 30 2 50 2Z" + "M49 81h2C53 87 47 91 51 98L49.4 98.8C44.6 91 50.6 87 49 81Z";
const cake = rect(46.5, 14, 7, 20) + "M50 0C54 5 55 7 55 9A5 5 0 0 1 45 9C45 7 46 5 50 0Z" + "M28 36H72A5 5 0 0 1 77 41V56C72 62 66 62 61 56C56 62 50 62 45 56C40 62 34 62 28 56C26 58 25 59 23 60V41A5 5 0 0 1 28 36Z" + "M15 62H85A6 6 0 0 1 91 68V80C85 87 78 87 71 80C64 87 57 87 50 80C43 87 36 87 29 80C22 87 15 87 9 80V68A6 6 0 0 1 15 62Z" + "M9 88C16 92 23 91 29 87C36 92 43 92 50 87C57 92 64 92 71 87C77 91 84 92 91 88V100H9Z";
const tree = "M50 0L55 9L50 12L45 9Z" + "M50 12L70 36H60L80 60H67L92 86H8L33 60H20L40 36H30Z" + rect(43, 88, 14, 12);
const bell = "M50 4A6 6 0 0 1 56 11C72 15 80 28 80 46C80 64 84 70 92 78H8C16 70 20 64 20 46C20 28 28 15 44 11A6 6 0 0 1 50 4Z" + "M39 82H61A11 11 0 0 1 39 82Z";
const gift = rect(6, 34, 38, 16) + rect(56, 34, 38, 16) + rect(11, 54, 33, 42) + rect(56, 54, 33, 42) + rect(46, 34, 8, 62) + "M49 32C30 32 20 26 20 17C20 8 32 6 39 13C44 18 47 25 49 32Z" + "M51 32C70 32 80 26 80 17C80 8 68 6 61 13C56 18 53 25 51 32Z";
const bible = "M48 20C38 12 22 10 4 12V82C22 80 38 82 48 90Z" + "M52 20C62 12 78 10 96 12V82C78 80 62 82 52 90Z" + hole(70, 28, 6, 34) + hole(62, 37, 22, 6);
const mic = "M50 2A17 17 0 0 1 67 19V44A17 17 0 0 1 33 44V19A17 17 0 0 1 50 2Z" + "M22 40H28V45A22 22 0 0 0 72 45V40H78V45A28 28 0 0 1 53 72.8V90H68V97H32V90H47V72.8A28 28 0 0 1 22 45Z";
const church = rect(48.5, 0, 3, 16) + rect(44, 4, 12, 3) + points([[50, 14], [70, 36], [70, 98], [58, 98], [58, 76], [42, 76], [42, 98], [30, 98], [30, 36]]) + points([[27, 54], [27, 98], [4, 98], [4, 66]]) + points([[73, 54], [96, 66], [96, 98], [73, 98]]);
const lamp = "M4 52C20 46 40 46 56 50C66 44 80 42 96 48C90 56 84 60 78 68C70 80 56 86 42 86C24 86 12 74 4 52Z" + "M6 46C-4 34 10 28 8 12C22 24 22 38 14 46Z" + rect(30, 88, 24, 6);

const SHAPE_LIST = {
  rect: { label: "Rectangle", group: "Basic", d: rect(0, 0, 100, 100) },
  circle: { label: "Circle", group: "Basic", d: circle(50, 50, 50) },
  half: { label: "Half circle", group: "Basic", d: "M0 100A50 100 0 0 1 100 100Z", ratio: 2 },
  quarter: { label: "Quarter circle", group: "Basic", d: "M0 0H100A100 100 0 0 1 0 100Z" },
  triangle: { label: "Triangle", group: "Basic", d: "M50 0L100 100H0Z" },
  slant: { label: "Slanted block", group: "Basic", d: "M22 0H100L78 100H0Z", ratio: 2 },
  wedge: { label: "Wedge", group: "Basic", d: "M0 0H100L0 100Z" },
  diamond: { label: "Diamond", group: "Basic", d: "M50 0L100 50L50 100L0 50Z" },
  hexagon: { label: "Hexagon", group: "Basic", d: "M50 0L93.3 25V75L50 100L6.7 75V25Z" },
  arch: { label: "Arch", group: "Basic", d: "M0 100V36C0 14 22 0 50 0C78 0 100 14 100 36V100Z", ratio: 0.72 },
  pill: { label: "Pill", group: "Basic", d: "M16.7 0H83.3A16.7 50 0 0 1 83.3 100H16.7A16.7 50 0 0 1 16.7 0Z", ratio: 3 },
  blob: { label: "Soft shape", group: "Basic", d: "M72 6C92 14 102 38 98 60C94 84 70 100 46 98C20 96 0 78 1 52C2 26 18 10 36 3C48 -2 60 1 72 6Z" },
  pebble: { label: "Pebble", group: "Basic", d: "M30 4C56 -6 92 8 99 38C105 66 82 98 50 99C20 100 2 82 1 54C0 30 10 11 30 4Z" },
  line: { label: "Line", group: "Basic", d: rect(0, 0, 100, 100), ratio: 60 },
  arrow: { label: "Arrow", group: "Basic", d: "M0 38H62V8L100 50L62 92V62H0Z", ratio: 1.7 },
  speech: { label: "Speech bubble", group: "Basic", d: "M12 0H88A12 14 0 0 1 100 14V62A12 14 0 0 1 88 76H42L20 100V76H12A12 14 0 0 1 0 62V14A12 14 0 0 1 12 0Z", ratio: 1.25 },
  brush: { label: "Brush stroke", group: "Basic", d: "M3 30C10 12 24 18 40 12C58 6 78 10 97 4L93 16L100 22L95 34L99 46L93 60L97 72C80 82 64 78 48 86C32 92 18 86 6 92L10 80L1 72L6 58L0 48Z", ratio: 4 },
  torn: { label: "Torn paper", group: "Basic", d: points([...Array.from({ length: 21 }, (_, i): [number, number] => [i * 5, 4 + ((i * 37) % 7) * 0.9]), ...Array.from({ length: 21 }, (_, i): [number, number] => [100 - i * 5, 96 - ((i * 53) % 7) * 0.9])]), ratio: 2 },
  wavy: { label: "Wave", group: "Basic", d: "M0 30C16 0 34 0 50 30C66 60 84 60 100 30V100H0Z", ratio: 3 },

  frame: { label: "Thin frame", group: "Frames", d: rect(0, 0, 100, 100) + hole(1.4, 1.4, 97.2, 97.2) },
  thick: { label: "Thick frame", group: "Frames", d: rect(0, 0, 100, 100) + hole(6, 6, 88, 88) },
  double: { label: "Double frame", group: "Frames", d: rect(0, 0, 100, 100) + hole(1.6, 1.6, 96.8, 96.8) + rect(3.6, 3.6, 92.8, 92.8) + hole(4.3, 4.3, 91.4, 91.4) },
  deco: { label: "Deco frame", group: "Frames", d: "M10 0H90V4H96V10H100V90H96V96H90V100H10V96H4V90H0V10H4V4H10ZM11 1.2V5.2H5.2V11H1.2V89H5.2V94.8H11V98.8H89V94.8H94.8V89H98.8V11H94.8V5.2H89V1.2Z" + rect(8, 8, 84, 84) + hole(8.6, 8.6, 82.8, 82.8) },
  scooped: { label: "Ticket", group: "Frames", d: "M10 0H90A10 10 0 0 0 100 10V90A10 10 0 0 0 90 100H10A10 10 0 0 0 0 90V10A10 10 0 0 0 10 0Z", ratio: 1.6 },
  ring: { label: "Ring", group: "Frames", d: circle(50, 50, 50) + circle(50, 50, 47, true) },
  rings: { label: "Double ring", group: "Frames", d: circle(50, 50, 50) + circle(50, 50, 48.4, true) + circle(50, 50, 46) + circle(50, 50, 45.2, true) },
  brackets: { label: "Corners", group: "Frames", d: "M0 0H22V3H3V22H0ZM100 0V22H97V3H78V0ZM100 100H78V97H97V78H100ZM0 100V78H3V97H22V100Z" },
  polaroid: { label: "Photo card", group: "Frames", d: rect(0, 0, 100, 100) + hole(6, 5, 88, 73), ratio: 0.84 },
  wreath: { label: "Open wreath", group: "Frames", d: wreath },
  garland: { label: "Berry wreath", group: "Frames", d: fullWreath },

  star: { label: "Star", group: "Badges", d: starry(5, 0.42) },
  sparkle: { label: "Sparkle", group: "Badges", d: "M50 0C53 34 66 47 100 50C66 53 53 66 50 100C47 66 34 53 0 50C34 47 47 34 50 0Z" },
  burst: { label: "Burst", group: "Badges", d: starry(18, 0.82) },
  spikes: { label: "Loud burst", group: "Badges", d: starry(12, 0.62) },
  seal: { label: "Seal", group: "Badges", d: flower(18, 3.4) },
  cookie: { label: "Scalloped circle", group: "Badges", d: flower(10, 6) },
  clover: { label: "Flower badge", group: "Badges", d: flower(6, 12) },
  shield: { label: "Shield", group: "Badges", d: "M50 0C64 8 82 12 98 12V46C98 74 78 92 50 100C22 92 2 74 2 46V12C18 12 36 8 50 0Z", ratio: 0.85 },
  banner: { label: "Ribbon", group: "Badges", d: ribbonEnd(0, 1) + ribbonEnd(100, -1) + rect(11, 12, 78, 60), ratio: 4 },
  flag: { label: "Pennant", group: "Badges", d: "M0 0H100V100L50 78L0 100Z", ratio: 0.7 },
  tag: { label: "Label", group: "Badges", d: "M0 0H84L100 50L84 100H0Z", ratio: 3 },

  leaf: { label: "Leaf", group: "Nature", d: leaf(0, 50, 100, 62, 0), ratio: 2 },
  sprig: { label: "Branch", group: "Nature", d: garland((t) => [4 + t * 86, 50 + Math.sin(t * 3) * 5], 9, 26, 7), ratio: 1 },
  corner: { label: "Leafy corner", group: "Nature", d: corner },
  flowers: { label: "Flower corner", group: "Nature", d: flowerCorner },
  bloom: { label: "Flower", group: "Nature", d: bloom(50, 50, 50) },
  sun: { label: "Sun", group: "Nature", d: circle(50, 50, 24) + Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TAU; return points([[50 + Math.cos(a - 0.09) * 30, 50 + Math.sin(a - 0.09) * 30], [50 + Math.cos(a) * 50, 50 + Math.sin(a) * 50], [50 + Math.cos(a + 0.09) * 30, 50 + Math.sin(a + 0.09) * 30]]); }).join("") },
  moon: { label: "Moon", group: "Nature", d: "M64 2A50 50 0 1 0 98 66A40 40 0 1 1 64 2Z" },
  cloud: { label: "Cloud", group: "Nature", d: "M22 96A22 27 0 0 1 16 44A24 32 0 0 1 56 20A26 34 0 0 1 86 52A18 23 0 0 1 82 96Z", ratio: 1.6 },
  drop: { label: "Drop", group: "Nature", d: "M50 0C62 24 86 42 86 66A36 34 0 0 1 14 66C14 42 38 24 50 0Z", ratio: 0.8 },

  flame: { label: "YBFI flame", group: "Faith", d: squareFlame, ratio: 100 / 170 },
  cross: { label: "Cross", group: "Faith", d: "M40 0H60V28H92V48H60V100H40V48H8V28H40Z", ratio: 0.72 },
  dove: { label: "Dove", group: "Faith", d: dove, ratio: 1.05 },
  crown: { label: "Crown", group: "Faith", d: crown, ratio: 1.3 },
  bible: { label: "Open Bible", group: "Faith", d: bible, ratio: 1.3 },
  candle: { label: "Candle", group: "Faith", d: candle, ratio: 0.6 },
  church: { label: "Church", group: "Faith", d: church },
  lamp: { label: "Oil lamp", group: "Faith", d: lamp, ratio: 1.3 },
  fish: { label: "Fish", group: "Faith", d: "M2 50C24 14 58 14 82 44L98 24V76L82 56C58 86 24 86 2 50ZM10 50C30 78 56 76 78 50C56 24 30 22 10 50Z", ratio: 2.1 },

  heart: { label: "Heart", group: "Celebration", d: "M50 96C18 70 0 50 0 28C0 10 14 2 26 2C37 2 46 9 50 19C54 9 63 2 74 2C86 2 100 10 100 28C100 50 82 70 50 96Z" },
  balloon: { label: "Balloon", group: "Celebration", d: balloon, ratio: 0.72 },
  cake: { label: "Cake", group: "Celebration", d: cake },
  gift: { label: "Gift", group: "Celebration", d: gift },
  bell: { label: "Bell", group: "Celebration", d: bell },
  tree: { label: "Christmas tree", group: "Celebration", d: tree, ratio: 0.8 },
  nativity: { label: "Star of Bethlehem", group: "Celebration", d: "M50 0L53.5 27L70 15L58 31.5L100 35L58 38.5L70 55L53.5 43L50 100L46.5 43L30 55L42 38.5L0 35L42 31.5L30 15L46.5 27Z", ratio: 0.8 },
  bauble: { label: "Bauble", group: "Celebration", d: circle(50, 60, 40) + rect(41, 10, 18, 9) + circle(50, 6, 6) + circle(50, 6, 3.6, true), ratio: 0.85 },
  mic: { label: "Microphone", group: "Celebration", d: mic, ratio: 0.7 },
  bunting: { label: "Bunting", group: "Celebration", d: "M0 4C30 30 70 30 100 4L100 7C70 33 30 33 0 7Z" + [[4, 9], [20, 19], [36.5, 24.5], [53.5, 24.7], [70, 20], [86, 11]].map(([x, y]) => points([[x, y], [x + 11, y + (x < 45 ? 3 : -3)], [x + 5.5 + (x < 45 ? -4 : 4), y + 62]])).join(""), ratio: 4.5 },
} satisfies Record<string, Shape>;

export type ShapeKey = keyof typeof SHAPE_LIST;
export const SHAPES: Record<string, Shape> = SHAPE_LIST;
export const SHAPE_GROUPS = ["Basic", "Frames", "Badges", "Nature", "Faith", "Celebration"] as const;
/** The shapes that a photo looks good in. */
export const PHOTO_SHAPES: ShapeKey[] = ["rect", "circle", "arch", "flame", "heart", "hexagon", "blob", "pebble", "cookie", "clover", "seal", "star", "brush", "torn", "slant", "scooped", "shield", "diamond", "quarter", "half", "leaf", "speech"];
