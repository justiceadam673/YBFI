import { Board, HOW_MANY_SCHEMES } from "./board";
import { PALETTES, SCHEMES, type Mood } from "./colours";
import { FONT_PAIRS } from "./fonts";
import { LAYOUTS } from "./layouts";
import { PATTERNS } from "./patterns";
import type { Ruler } from "./text";
import type { Design, DesignElement, Recipe, Words } from "./types";

/** How many ways each layout can be varied. */
export const VARIANTS = 100;

const SIZES: [Exclude<keyof Recipe, "colors">, number][] = [["layout", LAYOUTS.length], ["palette", PALETTES.length], ["scheme", SCHEMES], ["fonts", FONT_PAIRS.length], ["pattern", PATTERNS.length], ["variant", VARIANTS]];
/** Every layout in every colour set, with every pair of fonts, every pattern and every variation. */
export const DESIGN_COUNT = LAYOUTS.length * HOW_MANY_SCHEMES * FONT_PAIRS.length * PATTERNS.length * VARIANTS;

/** Each design has a number from 1, which gives the same design again. */
export const numberOf = (recipe: Recipe) => SIZES.reduce((total, [key, size]) => total * size + (recipe[key] % size), 0) + 1;
export function recipeOf(number: number): Recipe {
  let left = Math.min(DESIGN_COUNT, Math.max(1, Math.floor(number) || 1)) - 1;
  const recipe = {} as Recipe;
  for (const [key, size] of [...SIZES].reverse()) {
    recipe[key] = left % size;
    left = Math.floor(left / size);
  }
  return recipe;
}

export interface Wish {
  mood?: Mood | null;
  /** With a photo, most suggestions have a place for it. */
  photos?: number;
  /** Parts that must stay as they are. */
  keep?: Partial<Recipe>;
  layouts?: string[];
}

const choose = <T,>(items: T[]) => items[Math.floor(Math.random() * items.length)];
const matching = (moods: Mood[][], wanted: Mood[]) => {
  const fit = moods.flatMap((list, index) => (list.some((mood) => wanted.includes(mood)) ? [index] : []));
  return fit.length ? fit : moods.map((_, index) => index);
};

/** A fresh design whose layout, colours and fonts suit each other. */
export function suggest({ mood, photos = 0, keep = {}, layouts }: Wish = {}): Recipe {
  let open = LAYOUTS.flatMap((layout, index) => ((!mood || layout.moods.includes(mood)) && (!layouts || layouts.includes(layout.key)) ? [index] : []));
  if (!open.length) open = LAYOUTS.map((_, index) => index);
  if (photos && Math.random() < 0.75) open = open.filter((index) => LAYOUTS[index].photos).length ? open.filter((index) => LAYOUTS[index].photos) : open;
  const layout = keep.layout ?? choose(open);
  const wanted: Mood[] = mood ? [mood] : [choose(LAYOUTS[layout].moods)];
  return {
    layout,
    palette: choose(matching(PALETTES.map((item) => item.moods), wanted)),
    scheme: choose([0, 0, 1, 1, 2, 2, 3]),
    fonts: choose(matching(FONT_PAIRS.map((item) => item.moods), wanted)),
    pattern: Math.floor(Math.random() * PATTERNS.length),
    variant: Math.floor(Math.random() * VARIANTS),
    ...keep,
  };
}

export interface Content {
  format: string;
  words: Words;
  photos: string[];
  showLogo: boolean;
}

/** Lays the content out. The recipe's fonts must have arrived, because the words are measured. */
export function compose(recipe: Recipe, { format, words, photos, showLogo }: Content, ruler: Ruler): Design {
  const board = new Board(recipe, format, words, photos, showLogo, ruler);
  LAYOUTS[recipe.layout % LAYOUTS.length].draw(board);
  return { format, background: board.background, elements: board.elements, recipe, words, photos, showLogo };
}

export const recipeFonts = (recipe: Recipe) => {
  const { display, body, script } = FONT_PAIRS[recipe.fonts % FONT_PAIRS.length];
  return [display, body, { ...body, weight: 700 }, script].map(({ font, weight }) => ({ font, weight }));
};

/**
 * Lays the design out again after its words, photos or size changed.
 * Parts that were changed by hand stay as they are, apart from their words and photo, and so does everything that was added.
 */
export function recompose(design: Design, changes: Partial<Content & { recipe: Recipe }>, ruler: Ruler): Design {
  const fresh = compose(changes.recipe ?? design.recipe, { ...design, ...changes }, ruler);
  const kept = new Map(design.elements.filter((element) => element.part && element.touched).map((element) => [element.part, element]));
  const elements: DesignElement[] = [];
  for (const element of fresh.elements) {
    const old = kept.get(element.part);
    kept.delete(element.part);
    if (!old) elements.push(element);
    else if (old.kind === "text" && element.kind === "text") elements.push({ ...old, text: element.text });
    else if (old.kind === "photo" && element.kind === "photo") elements.push({ ...old, asset: element.asset });
    else elements.push(old);
  }
  // A part whose words were emptied is gone, so only what people added themselves is put back on top.
  const own = design.elements.filter((element) => !element.part || (kept.has(element.part) && element.kind !== "text"));
  let all = [...elements, ...own];
  // Layers that people moved keep their order, as long as the layout still has the same parts.
  const order = new Map(design.elements.map((element, index) => [element.id, index]));
  if (!changes.recipe && all.every((element) => order.has(element.id))) all = all.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
  const ownBackground = design.ownBackground && !changes.recipe;
  return { ...fresh, ownBackground, background: ownBackground ? design.background : fresh.background, elements: all };
}
