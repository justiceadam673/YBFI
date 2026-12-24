/*
 * Makes the design studio's searchable drawings, public/studio/icons.json, from the Lucide icons (ISC licence):
 *   npm pack lucide-static && tar xf lucide-static-*.tgz && node scripts/studio-icons.mjs package
 * Every icon becomes one path in a 24 x 24 box, followed by the words people may search for.
 */
import { readFile, writeFile } from "node:fs/promises";

const folder = process.argv[2];
const read = async (name) => JSON.parse(await readFile(`${folder}/${name}.json`, "utf8"));
const [icons, tags] = await Promise.all([read("icon-nodes"), read("tags")]);

const ellipse = (cx, cy, rx, ry) => `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`;
const outline = ([kind, given]) => {
  const a = Object.fromEntries(Object.entries(given).map(([key, value]) => [key, Number.isNaN(Number(value)) ? value : Number(value)]));
  // A path may start with a relative move, which would follow on from the path before it.
  if (kind === "path") return a.d.startsWith("m") ? `M0 0${a.d}` : a.d;
  if (kind === "circle") return ellipse(a.cx, a.cy, a.r, a.r);
  if (kind === "ellipse") return ellipse(a.cx, a.cy, a.rx, a.ry);
  if (kind === "line") return `M${a.x1} ${a.y1}L${a.x2} ${a.y2}`;
  if (kind === "polyline" || kind === "polygon") return `M${a.points}${kind === "polygon" ? "Z" : ""}`;
  if (kind !== "rect") throw new Error(`Unknown part: ${kind}`);
  const r = a.rx ?? a.ry ?? 0;
  const { x = 0, y = 0, width: w, height: h } = a;
  const corner = (dx, dy) => (r ? `a${r} ${r} 0 0 1 ${dx} ${dy}` : "");
  return `M${x + r} ${y}h${w - 2 * r}${corner(r, r)}v${h - 2 * r}${corner(-r, r)}h${2 * r - w}${corner(-r, -r)}v${2 * r - h}${corner(r, -r)}Z`;
};

const lines = Object.entries(icons).map(([name, parts]) => `${JSON.stringify(name)}:${JSON.stringify([parts.map(outline).join(""), (tags[name] ?? []).join(" ")])}`);
await writeFile(new URL("../public/studio/icons.json", import.meta.url), `{${lines.join(",\n")}}`);
console.log(`${lines.length} drawings saved.`);
