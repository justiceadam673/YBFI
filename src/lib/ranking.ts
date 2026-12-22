/** Words are compared by their beginning, so "praying" and "prayer" both match "pray". */
const STEM = 4;
const COMMON = new Set("about after also been could does dont from give have help into just know like make message more need please should some sermon tell than that them then there they this want what when where which will with would your confession confessions scripture scriptures bible teach teaching".split(" ").map((word) => word.slice(0, STEM)));

const stems = (text: string) => new Set((text.toLowerCase().match(/\p{L}{4,}/gu) ?? []).map((word) => word.slice(0, STEM)).filter((stem) => !COMMON.has(stem)));

/** Puts the items that share the most telling words with the question first. Equal ones keep their order. */
export function rankByQuestion<T>(items: T[], question: string, textOf: (item: T) => string): T[] {
  const asked = stems(question);
  const words = items.map((item) => stems(textOf(item)));
  // A word that only a few items have says more than one that all of them have.
  const weight = (stem: string) => Math.log(1 + items.length / (1 + words.filter((set) => set.has(stem)).length));
  const scores = words.map((set) => [...asked].reduce((sum, stem) => sum + (set.has(stem) ? weight(stem) : 0), 0));
  return items.map((item, i) => ({ item, score: scores[i] })).sort((a, b) => b.score - a.score).map(({ item }) => item);
}
