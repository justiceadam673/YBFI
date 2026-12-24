/* Checks the design studio's numbers and layouts. Needs no database: node --test tests/design.test.mjs */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import ts from "typescript";

// The studio's files import each other the way Next.js reads them: "@/lib/…" and no file ending.
registerHooks({
  resolve(name, context, next) {
    const base = name.startsWith("@/") ? new URL(`../src/${name.slice(2)}`, import.meta.url) : name.startsWith(".") ? new URL(name, context.parentURL) : null;
    return base && existsSync(fileURLToPath(base) + ".ts") ? next(`${base.href}.ts`, context) : next(base?.href ?? name, context);
  },
  load(url, context, next) {
    if (!/\/src\/.*\.(ts|json)$/.test(url)) return next(url, context);
    const text = readFileSync(fileURLToPath(url), "utf8");
    const source = url.endsWith(".json") ? `export default ${text}` : ts.transpile(text, { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 });
    return { format: "module", shortCircuit: true, source };
  },
});
const { compose, DESIGN_COUNT, numberOf, recipeOf, recipeFonts, suggest } = await import("../src/lib/design/compose.ts");
const { LAYOUTS } = await import("../src/lib/design/layouts.ts");
const { FORMATS } = await import("../src/lib/design/types.ts");
const { FONTS } = await import("../src/lib/design/fonts.ts");

/** Stands in for the browser's own measuring: every letter is about half as wide as it is tall. */
const ruler = { width: (text) => text.length * 55, capital: () => 70 };
const words = { kicker: "You are invited", headline: "Night of Worship", detail: "An evening of praise", when: "Friday, 5 pm", where: "Main Hall, Jos", name: "Ada", footer: "ybfi.vercel.app" };

test("every design number opens the same design again", () => {
  assert.equal(DESIGN_COUNT, 1_971_600_000);
  for (const number of [1, 2, 1_234_567, 538_882_166, DESIGN_COUNT]) assert.equal(numberOf(recipeOf(number)), number);
  for (let i = 0; i < 200; i++) {
    const number = numberOf(suggest());
    assert.ok(number >= 1 && number <= DESIGN_COUNT);
    assert.equal(numberOf(recipeOf(number)), number);
  }
});

test("every layout works in every size, with and without photos", () => {
  LAYOUTS.forEach(({ key }, layout) => {
    for (const format of FORMATS) for (const photos of [[], ["a.jpg"], ["a.jpg", "b.jpg", "c.jpg"]]) {
      const recipe = { ...recipeOf(987_654_321), layout };
      const { elements } = compose(recipe, { format: format.key, words, photos, showLogo: true }, ruler);
      const name = `${key} in ${format.key}`;
      assert.ok(elements.some((item) => item.kind === "text" && item.text === words.headline), `${name} shows the main words`);
      for (const item of elements) assert.ok([item.x, item.y, item.w, item.h].every(Number.isFinite), `${name} places everything`);
      assert.equal(new Set(elements.map((item) => item.id)).size, elements.length, `${name} has no repeated ids`);
    }
  });
});

test("every font a design asks for is on the site", () => {
  for (let i = 0; i < 300; i++) for (const { font } of recipeFonts(suggest())) assert.ok(FONTS.includes(font), font);
  const files = JSON.parse(readFileSync(new URL("../src/lib/design/fontFiles.json", import.meta.url), "utf8"));
  const named = JSON.stringify(files).match(/[\w-]+\.woff2/g) ?? [];
  for (const file of named) assert.ok(existsSync(new URL(`../public/studio/fonts/${file}`, import.meta.url)), file);
});
