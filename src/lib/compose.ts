import { BAND, type DrumKey, type InstrumentKey } from "./band.ts";

/** Writes a new song. The same feeling and seed always give the same song; another seed gives another one. */
export const FEELINGS = [
  { key: "glad", label: "Joyful" },
  { key: "worship", label: "Worship" },
  { key: "fire", label: "Afro praise" },
  { key: "quiet", label: "Quiet" },
  { key: "bold", label: "Big and bold" },
] as const;
export type Feeling = (typeof FEELINGS)[number]["key"];

/** Times and lengths are in beats, four to a bar. */
export interface ScoreNote {
  at: number;
  pitch: number;
  length: number;
  loud: number;
}

export interface Score {
  name: string;
  bpm: number;
  bars: number;
  layers: Partial<Record<InstrumentKey | DrumKey, ScoreNote[]>>;
  /** The bars before which a rush of wind builds up. */
  swells: number[];
}

type Random = () => number;
/** A small random generator that can be started again from the same seed. */
const randomFrom = (seed: number): Random => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const pick = <Item>(random: Random, items: readonly Item[]) => items[Math.floor(random() * items.length)];

const SCALE = [0, 2, 4, 5, 7, 9, 11];
/** The chords of a major key: the step of the bass, and the steps of the voices. */
const CHORDS: Record<string, [number, number[]]> = {
  "1": [0, [0, 2, 4]],
  "1add": [0, [0, 1, 4]],
  "1/3": [2, [0, 2, 4]],
  "2": [1, [1, 3, 5]],
  "2m7": [1, [1, 3, 5, 0]],
  "3": [2, [2, 4, 6]],
  "4": [3, [3, 5, 0]],
  "4add": [3, [3, 4, 0]],
  "4maj": [3, [3, 5, 0, 2]],
  "5": [4, [4, 6, 1]],
  "5/7": [6, [4, 6, 1]],
  "5sus": [4, [4, 0, 1]],
  "6": [5, [5, 0, 2]],
  "6m7": [5, [5, 0, 2, 4]],
};

type Hit = (beat: number, pitch: number, length: number, louder?: number) => void;
interface Bar {
  bass: number;
  /** From the bass up to the chord note that goes best with it, usually a fifth. */
  fifth: number;
  /** The voices of the chord from low to high, and the same with the lowest one again on top. */
  voices: number[];
  top: number[];
  number: number;
}
type Pattern = (hit: Hit, bar: Bar) => void;

/** The ways in which an instrument can play the chord of a bar. */
const PATTERNS = {
  hold: (hit, { voices }) => voices.forEach((pitch) => hit(0, pitch, 4.05)),
  under: (hit, { voices }) => voices.forEach((pitch) => hit(0, pitch - 12, 4.05)),
  wide: (hit, { voices }) => [voices[0] - 12, ...voices, voices[0] + 12].forEach((pitch) => hit(0, pitch, 4.05)),
  broken: (hit, { bass, top, number }) => {
    hit(0, bass + 12, 3.8);
    [0, 2, 1, 3, 2, 1, 3, 2].forEach((n, i) => hit(i / 2, top[n % top.length] + (i === 3 && number % 2 ? 12 : 0), 1.3, i % 4 ? -4 : 3));
  },
  slowly: (hit, { bass, top, number }) => {
    hit(0, bass + 12, 3.9);
    [1, 2, 3, number % 2 ? 1 : 2].forEach((n, i) => hit(i, top[n % top.length], 2, i ? -6 : -1));
  },
  ripple: (hit, { voices, number }) => {
    const up = [voices[0] - 12, ...voices, ...voices.map((pitch) => pitch + 12)];
    const path = number % 2 ? [...up.slice(0, 6).reverse(), up[1], up[2]] : [...up.slice(0, 6), up[4], up[3]];
    path.forEach((pitch, i) => hit(i / 2, pitch, 1.6, i ? -6 : 0));
  },
  stab: (hit, { top }) => [[0, 0.9], [1.5, 0.4], [2.5, 1.2]].forEach(([at, length]) => top.forEach((pitch) => hit(at, pitch, length))),
  offbeat: (hit, { voices }) => [0.5, 1.5, 2.5, 3.5].forEach((at) => voices.forEach((pitch) => hit(at, pitch, 0.3, -4))),
  picked: (hit, { top, number }) =>
    [[0, 3], [0.5, 2], [0.75, 1], [1.25, 2], [1.75, 3], [2.25, 2], [2.5, 1], [3, 2], [3.25, 3], [3.75, 2]].forEach(([at, n]) => hit(at, top[n % top.length] + (number % 4 === 3 && at >= 3 ? 12 : 0), 0.3, at % 1 ? 8 : 0)),
  strum: (hit, { voices, top }) =>
    [[0, 1.4, 2], [1.5, 0.4, -10], [2, 0.9, -2], [3, 0.4, -6], [3.5, 0.4, -12]].forEach(([at, length, louder]) => [voices[0] - 12, ...top].forEach((pitch, i) => hit(at + i * 0.018, pitch, length, louder))),
  drive: (hit, { top }) => [0, 1, 2, 1, 3, 1, 2, 1].forEach((n, i) => hit(i / 2, top[n % top.length], 0.42, i % 4 ? 0 : 9)),
  low: (hit, { bass }) => hit(0, bass, 3.8),
  walk: (hit, { bass, fifth }) => [[0, 1.3, 0], [1.5, 0.4, 0], [2, 0.45, fifth], [2.75, 0.2, 12], [3, 0.45, 0], [3.5, 0.4, 0]].forEach(([at, length, up]) => hit(at, bass + up < 53 ? bass + up : bass, length, at ? 2 : 14)),
  bounce: (hit, { bass, fifth }) => [[0, 0.6, 0], [0.75, 0.5, 0], [1.5, 0.4, 12], [2.25, 0.5, 0], [2.75, 0.3, fifth], [3.25, 0.3, 12], [3.5, 0.4, 0]].forEach(([at, length, up]) => hit(at, bass + up < 55 ? bass + up : bass, length, at ? 4 : 14)),
} satisfies Record<string, Pattern>;

type Strike = (drum: DrumKey, at: number[], loud: number) => void;
type Beat = (strike: Strike, energy: number, bar: number) => void;
const every = (step: number, from = 0) => Array.from({ length: Math.ceil((4 - from) / step) }, (_, i) => from + i * step);

const BEATS = {
  highlife: (strike, energy, bar) => {
    strike("kick", bar % 2 ? [0, 1.5, 2.5] : [0, 1.75, 2.5], 98);
    strike("snare", [1, 3], 84 + energy * 3);
    strike("hat", every(0.5), 52);
    strike("shaker", every(0.25), 46);
    strike("conga", [0.75, 2.25, 2.75, 3.75], 70);
    strike("low", [1.5, 3.25], 70);
    if (energy >= 4) strike("clap", [1, 3], 88);
    if (energy >= 4) strike("open", [3.5], 54);
  },
  afro: (strike, energy, bar) => {
    strike("kick", bar % 2 ? [0, 1.5, 2, 3.5] : [0, 1.5, 3], 100);
    strike("rim", [0.75, 1.5, 2.5, 3], 80);
    strike("shaker", every(0.25), 52);
    strike("conga", [0.75, 1.75, 2.75, 3.25], 72);
    strike("low", [1.25, 3.75], 70);
    if (energy >= 3) strike("snare", [1, 3], 74);
    if (energy >= 4) strike("clap", [1, 3], 92);
    if (energy >= 4) strike("tamb", every(0.5), 60);
  },
  gospel: (strike, energy, bar) => {
    strike("kick", bar % 2 ? [0, 0.75, 2, 2.75] : [0, 2, 2.5], 94);
    strike("clap", [1, 3], 80 + energy * 3);
    strike("tamb", every(0.5), 56);
    strike("hat", every(0.5, 0.25), 48);
    if (energy >= 4) strike("snare", [1, 3], 84);
  },
  claps: (strike, energy) => {
    strike("kick", energy > 2 ? [0, 2, 2.5] : [0, 2], 86 + energy * 3);
    strike("clap", [1, 3], 78 + energy * 4);
    strike("tamb", every(0.5), 54);
    strike("shaker", every(0.25), 42);
  },
  ballad: (strike, energy, bar) => {
    strike("kick", energy > 2 ? [0, 2.5] : [0], 78 + energy * 5);
    strike(energy < 3 ? "rim" : "snare", [2], 60 + energy * 7);
    strike("shaker", every(0.5), 48);
    if (energy >= 4) strike("hat", every(0.5), 50);
    if (energy >= 4 && bar % 2) strike("tom3", [3.5], 74);
  },
  epic: (strike, energy) => {
    strike("tom3", [0, 0.75, 1.5, 2, 2.75, 3.5], 84 + energy * 5);
    strike("kick", [0, 2], 104);
    strike("tom2", [1.25, 3.25], 74 + energy * 4);
    if (energy >= 4) strike("snare", [1, 3], 92);
    if (energy >= 4) strike("tamb", every(0.5), 56);
  },
  pulse: (strike, energy, bar) => {
    strike("kick", [0, 1, 2, 3], 76 + energy * 4 + (bar % 4) * 4);
    strike("shaker", every(0.25), 44 + (bar % 4) * 6);
  },
} satisfies Record<string, Beat>;

/** Which instrument plays which pattern. */
type Players = Partial<Record<InstrumentKey, keyof typeof PATTERNS>>;
type BeatKey = keyof typeof BEATS;

interface Style {
  bpm: [number, number];
  /** What may play in the quiet, the middle and the full parts, one of each list. */
  soft: Players[];
  middle: Players[];
  full: Players[];
  beats: BeatKey[];
  /** The instruments for the tune: alone in a verse, and together in a chorus. */
  leads: InstrumentKey[];
  choruses: InstrumentKey[][];
  /** The rhythms of the tune, one bar each: the beat and the length of every note. */
  rhythms: [number, number][][];
  intro: string[];
  verse: string[];
  bridge: string[];
  chorus: string[];
  names: [string[], string[]];
}

const LIVELY: Style["rhythms"] = [
  [[0, 1], [1, 0.5], [1.5, 1.5], [3, 0.5], [3.5, 0.5]],
  [[0, 0.5], [0.75, 0.5], [1.5, 1], [2.5, 0.5], [3, 1]],
  [[0, 1.5], [1.5, 0.5], [2, 1], [3, 1]],
  [[0.5, 0.5], [1, 0.5], [1.5, 1], [2.5, 0.5], [3, 0.75]],
  [[0, 0.75], [0.75, 0.75], [1.5, 0.5], [2, 1.5], [3.5, 0.5]],
  [[0, 0.5], [0.5, 1], [2, 0.5], [2.5, 0.5], [3, 1]],
  [[0, 1.5], [1.5, 2]],
];
const FLOWING: Style["rhythms"] = [
  [[0, 3], [3, 1]],
  [[0, 2], [2, 2]],
  [[0, 1.5], [1.5, 0.5], [2, 2]],
  [[0, 2], [2, 1], [3, 1]],
  [[0, 1], [1, 2], [3, 1]],
  [[1, 1], [2, 1], [3, 1]],
  [[0, 2.5], [2.5, 0.5], [3, 1]],
];

const VERSES = ["1 5/7 6 4", "6 4 1 5", "1 4add 6 5", "1 1/3 4 5", "4 1 5 6", "1 3 4 5", "1 6 4 5", "6 5 4 5"];
const CHORUSES = ["4 5 3 6 4 5 1 1", "1 5 6 4 1 5 4 1", "4 1 5 6 4 1 5 1", "6 4 1 5 6 4 5 1", "4 5 6 1/3 4 5 1 1", "1 4 6 5 1 4 5 1", "1 1/3 4 5 6 4 5 1"];
const BRIDGES = ["2 4 6 5", "4 5 6 6", "6 5/7 1 4", "4 1/3 2 5", "2 6 4 5"];

const STYLES: Record<Feeling, Style> = {
  glad: {
    bpm: [92, 112],
    soft: [{ piano: "broken", pad: "under" }, { nylon: "picked", pad: "under" }, { guitar: "strum", pad: "under" }, { rhodes: "offbeat", nylon: "picked" }],
    middle: [{ piano: "stab", guitar: "picked", bass: "walk", pad: "under" }, { guitar: "strum", nylon: "picked", bass: "walk" }, { rhodes: "stab", guitar: "picked", bass: "bounce" }, { piano: "offbeat", nylon: "picked", organ: "hold", bass: "walk" }],
    full: [{ piano: "stab", guitar: "picked", strings: "wide", choir: "hold", bass: "walk" }, { guitar: "strum", piano: "stab", organ: "hold", oohs: "hold", bass: "walk" }, { piano: "offbeat", guitar: "strum", brass: "stab", choir: "hold", bass: "bounce" }],
    beats: ["highlife", "claps", "gospel"],
    leads: ["kalimba", "flute", "box", "marimba", "nylon"],
    choruses: [["trumpet", "kalimba"], ["flute", "marimba"], ["box", "marimba"], ["violin", "kalimba"], ["trumpet", "flute"]],
    rhythms: LIVELY,
    intro: ["1 4add 1 4add", "1 4add 6 4add", "4 5 1 1", "6 4 1 5"],
    verse: VERSES,
    bridge: BRIDGES,
    chorus: CHORUSES,
    names: [["Golden", "Morning", "Brighter", "Dancing", "Open", "New", "Sunlit", "Happy"], ["Praise", "Harvest", "Gladness", "Songs", "Season", "Joy", "Doors", "Day"]],
  },
  worship: {
    bpm: [64, 78],
    soft: [{ piano: "slowly", pad: "under" }, { piano: "broken", halo: "under" }, { nylon: "ripple", pad: "under" }, { rhodes: "slowly", pad: "under", cello: "low" }],
    middle: [{ piano: "broken", pad: "under", strings: "hold", bass: "low" }, { piano: "slowly", pad: "under", oohs: "hold", bass: "low" }, { rhodes: "slowly", strings: "hold", cello: "low", bass: "low" }],
    full: [{ piano: "broken", strings: "wide", choir: "hold", bass: "low" }, { piano: "broken", organ: "hold", strings: "wide", oohs: "hold", bass: "low" }, { piano: "slowly", harp: "ripple", choir: "wide", strings: "hold", bass: "low" }],
    beats: ["ballad"],
    leads: ["violin", "flute", "cello", "piano"],
    choruses: [["horn"], ["violin"], ["violin", "flute"], ["horn", "violin"], ["trumpet"]],
    rhythms: FLOWING,
    intro: ["1add 4maj 1add 4maj", "4maj 1/3 4maj 5sus", "6m7 4maj 1add 5sus"],
    verse: ["1 5/7 6 4", "6 4 1 5", "1 1/3 4 5sus", "4 1/3 2m7 5sus", "1 6m7 4maj 5"],
    bridge: ["2m7 4 6 5", "6 4 1/3 5sus", "4 5/7 6 5"],
    chorus: ["1 5/7 6 4 1 5 4 1", "4 5 6 1/3 4 5sus 1 1", "4 1 5 6 4 1/3 5sus 1", "6 4 1 5 6 4 5sus 1"],
    names: [["Holy", "Nearer", "Mercy", "Throne", "Surrendered", "Gracious", "Hallowed", "Tender"], ["Place", "Presence", "Hour", "Fire", "Offering", "Hands", "Mountain", "Oil"]],
  },
  fire: {
    bpm: [102, 116],
    soft: [{ marimba: "picked", pad: "under" }, { nylon: "picked", rhodes: "offbeat" }, { rhodes: "offbeat", pad: "under", bass: "bounce" }],
    middle: [{ marimba: "picked", rhodes: "offbeat", pad: "under", bass: "bounce" }, { nylon: "picked", piano: "offbeat", bass: "bounce" }, { guitar: "picked", organ: "hold", rhodes: "stab", bass: "walk" }],
    full: [{ piano: "offbeat", brass: "stab", organ: "hold", choir: "hold", bass: "bounce" }, { marimba: "picked", brass: "stab", choir: "hold", strings: "hold", bass: "bounce" }, { guitar: "picked", piano: "stab", brass: "stab", oohs: "hold", bass: "bounce" }],
    beats: ["afro", "afro", "highlife"],
    leads: ["kalimba", "flute", "marimba", "nylon"],
    choruses: [["trumpet", "kalimba"], ["flute", "kalimba"], ["trumpet"], ["trumpet", "marimba"]],
    rhythms: LIVELY.slice(1),
    intro: ["6 4 1 5", "1 4 1 4", "4 5 6 6"],
    verse: VERSES,
    bridge: BRIDGES,
    chorus: CHORUSES,
    names: [["Burning", "Jubilee", "Lagos", "Shouting", "Unquenched", "Victory", "Rushing", "Mighty"], ["Flame", "Dance", "Drums", "Wind", "Praise", "Steps", "Glory", "Shout"]],
  },
  quiet: {
    bpm: [60, 72],
    soft: [{ harp: "ripple", halo: "under" }, { piano: "slowly", halo: "under" }, { nylon: "ripple", pad: "under" }, { rhodes: "slowly", halo: "under" }],
    middle: [{ harp: "ripple", pad: "under", strings: "hold" }, { piano: "slowly", pad: "under", cello: "low" }, { nylon: "ripple", pad: "under", oohs: "hold" }],
    full: [{ harp: "ripple", piano: "slowly", pad: "under", strings: "wide", cello: "low" }, { piano: "broken", pad: "under", oohs: "hold", strings: "hold", cello: "low" }, { nylon: "ripple", piano: "slowly", strings: "wide", choir: "hold" }],
    beats: [],
    leads: ["flute", "cello", "box", "violin"],
    choruses: [["cello"], ["flute"], ["violin"], ["flute", "box"]],
    rhythms: FLOWING,
    intro: ["1add 4maj 6m7 4maj", "1add 4maj 1add 4maj", "4maj 6m7 4maj 5sus"],
    verse: ["1 5/7 6m7 4maj", "1add 6m7 4maj 5sus", "4maj 1/3 2m7 5sus", "6m7 4maj 1add 5sus"],
    bridge: ["2m7 4maj 6m7 5sus", "4maj 5/7 6m7 1/3"],
    chorus: ["4maj 5/7 6m7 1/3 4maj 5sus 1add 1add", "1 5/7 6m7 4maj 2m7 5sus 1add 1add", "6m7 4maj 1add 5sus 4maj 5sus 1add 1add"],
    names: [["Still", "Silent", "Evening", "Gentle", "Hidden", "Green", "Resting", "Quiet"], ["Waters", "Garden", "Dew", "Pastures", "Shadow", "Breath", "Well", "Prayer"]],
  },
  bold: {
    bpm: [80, 96],
    soft: [{ strings: "drive", pad: "under", cello: "low" }, { piano: "broken", strings: "hold", cello: "low" }, { piano: "drive", pad: "under", cello: "low" }],
    middle: [{ strings: "drive", oohs: "hold", bass: "low", pad: "under" }, { piano: "drive", strings: "hold", bass: "low", pad: "under" }, { strings: "drive", piano: "broken", bass: "low" }],
    full: [{ strings: "drive", brass: "stab", choir: "wide", bass: "walk" }, { piano: "drive", strings: "wide", choir: "hold", brass: "stab", bass: "low" }, { strings: "wide", choir: "wide", piano: "stab", organ: "hold", bass: "walk" }],
    beats: ["epic"],
    leads: ["horn", "cello", "violin"],
    choruses: [["horn", "violin"], ["trumpet", "horn"], ["trumpet", "violin"]],
    rhythms: [...FLOWING, LIVELY[2], LIVELY[6]],
    intro: ["6 4 6 4", "6 4 1 5", "1 4 6 5"],
    verse: ["6 4 1 5", "6 5 4 5", "1 5/7 6 4", "4 1 5 6"],
    bridge: BRIDGES,
    chorus: CHORUSES,
    names: [["Rising", "Unshaken", "Kingdom", "Chosen", "Faithful", "Lion", "Eternal", "Marching"], ["Generation", "Walls", "Builders", "Banner", "Nation", "Crown", "Promise", "Army"]],
  },
};

/** The pitch around which each leading instrument sounds best. */
const HOME: Partial<Record<InstrumentKey, number>> = { kalimba: 76, flute: 80, box: 84, marimba: 72, nylon: 70, violin: 74, cello: 55, horn: 62, trumpet: 69, piano: 74 };

type Tune = { at: number; step: number; length: number }[];

/** The step of the chord nearest to a step of the scale. */
const inChord = (step: number, chord: string) => {
  const tones = CHORDS[chord][1];
  for (let away = 0; ; away += 1) for (const near of [step - away, step + away]) if (tones.includes(((near % 7) + 7) % 7)) return near;
};

/** A tune over the chords. A short idea comes back, changes a little, and comes to rest at the end, as people sing. */
function writeTune(random: Random, chords: string[], rhythms: Style["rhythms"], middle: number): Tune {
  const idea = () => {
    const rhythm = pick(random, rhythms);
    return { rhythm, moves: rhythm.map(() => pick(random, [-2, -1, -1, 1, 1, 2, 0, 1, -1, 3])) };
  };
  const [call, answer, turn] = [idea(), idea(), idea()];
  const order = pick(random, [[call, answer, call, turn], [call, call, answer, turn], [call, answer, call, answer], [call, turn, call, answer]]);
  const tune: Tune = [];
  let step = inChord(middle + pick(random, [-2, 0, 2]), chords[0]);
  chords.forEach((chord, bar) => {
    const start = bar * 4;
    if (bar === chords.length - 1 || (bar % 4 === 3 && random() < 0.6)) {
      // A phrase rests on a long note, and the last one goes home.
      const rest = bar === chords.length - 1 && CHORDS[chord][1][0] === 0 ? 7 * Math.round(step / 7) : step;
      step = inChord(Math.max(middle - 6, Math.min(middle + 6, rest)), chord);
      tune.push({ at: start, step, length: 3.4 });
      return;
    }
    const { rhythm, moves } = order[bar % 4];
    rhythm.forEach(([at, length], i) => {
      let next = step + moves[i];
      if (next > middle + 5) next = step - Math.abs(moves[i]);
      if (next < middle - 4) next = step + Math.abs(moves[i]);
      // Notes that are heard clearly belong to the chord; the short ones between them may pass through.
      if (at % 2 === 0 || length >= 1 || i === rhythm.length - 1) next = inChord(next, chord);
      step = next;
      tune.push({ at: start + at, step, length });
    });
  });
  return tune;
}

export function compose(feeling: Feeling, seed: number): Score {
  const random = randomFrom(seed * 8 + FEELINGS.findIndex((item) => item.key === feeling));
  const style = STYLES[feeling];
  const [slowest, fastest] = style.bpm;
  const bpm = slowest + Math.floor(random() * (fastest - slowest + 1));
  const key = 57 + Math.floor(random() * 11);
  const score: Score = { name: style.names.map((words) => pick(random, words)).join(" "), bpm, bars: 0, layers: {}, swells: [] };
  let last = [60, 64, 67];

  const pitchOf = (step: number) => key + 12 * Math.floor(step / 7) + SCALE[((step % 7) + 7) % 7];
  /** Nobody plays exactly on the beat, or twice equally loud. */
  const add = (layer: InstrumentKey | DrumKey, at: number, pitch: number, length: number, loud: number, loose = 0.012) => {
    if (layer in BAND) {
      // A recording that is played much faster or slower sounds like a toy, so far notes move by an octave.
      const { low, step, count } = BAND[layer as InstrumentKey];
      while (pitch > low + step * (count - 1) + 5) pitch -= 12;
      while (pitch < low - 5) pitch += 12;
    }
    (score.layers[layer] ??= []).push({ at: Math.max(0, at + (random() * 2 - 1) * loose), pitch, length, loud: Math.max(20, Math.min(127, loud + (random() * 2 - 1) * 5)) });
  };

  /** Lays a chord as near as possible to the one before, so that the voices move smoothly. */
  const lay = (chord: string) => {
    const [root, steps] = CHORDS[chord];
    const free = steps.map((step) => (key + SCALE[step]) % 12);
    const centre = last.reduce((sum, pitch) => sum + pitch, 0) / last.length;
    const voices = steps.map((_, i) => {
      const old = last[i] ?? centre;
      let best = 0;
      for (let pitch = 54; pitch < 78; pitch += 1) {
        const far = (p: number) => Math.abs(p - old) + Math.abs(p - 65) * 0.25;
        if (free.includes(pitch % 12) && (!best || far(pitch) < far(best))) best = pitch;
      }
      free.splice(free.indexOf(best % 12), 1);
      return best;
    });
    last = voices.sort((a, b) => a - b);
    const low = 36 + ((key + SCALE[root]) % 12);
    const fifth = [7, 8, 5, 9].find((up) => voices.some((pitch) => (pitch - low - up) % 12 === 0)) ?? 12;
    return { bass: low > 44 ? low - 12 : low, fifth, voices: last, top: [...last, last[0] + 12] };
  };

  const section = (chords: string[], energy: number, players: Players, beat: BeatKey | null, { big = false, fill = false } = {}) => {
    const first = score.bars;
    if (big && first) score.swells.push(first);
    chords.forEach((chord, i) => {
      const at = score.bars * 4;
      const bar: Bar = { ...lay(chord), number: i };
      for (const [layer, pattern] of Object.entries(players) as [InstrumentKey, keyof typeof PATTERNS][]) {
        const steady = ["hold", "under", "wide"].includes(pattern);
        PATTERNS[pattern]((on, pitch, length, louder = 0) => add(layer, at + on, pitch, length, 52 + energy * 6 + louder, steady ? 0 : 0.012), bar);
      }
      const strike: Strike = (drum, times, loud) => times.forEach((on) => add(drum, at + on, 0, 0.2, loud, 0.006));
      if (beat) BEATS[beat](strike, energy, i);
      if (big && beat && !i) strike("crash", [0], 92);
      if (fill && beat && i === chords.length - 1) [["tom1", 2.5], ["tom1", 3], ["tom2", 3.25], ["tom2", 3.5], ["tom3", 3.75]].forEach(([drum, on], n) => strike(drum as DrumKey, [on as number], 78 + n * 7));
      score.bars += 1;
    });
    return first;
  };
  const sing = (tune: Tune, bar: number, leads: InstrumentKey[], loud: number) => {
    const mean = tune.reduce((sum, note) => sum + pitchOf(note.step), 0) / tune.length;
    for (const lead of leads) {
      const octave = Math.round((HOME[lead]! - mean) / 12) * 12;
      for (const note of tune) add(lead, bar * 4 + note.at, pitchOf(note.step) + octave, note.length * 0.96, loud, 0.008);
    }
  };

  const split = (chords: string) => chords.split(" ");
  const soft = pick(random, style.soft);
  const middle = pick(random, style.middle);
  const full = pick(random, style.full);
  const beat = style.beats.length ? pick(random, style.beats) : null;
  const lift = beat && beat !== "ballad" ? "pulse" : beat;
  const verse = split(pick(random, style.verse));
  const chorus = split(pick(random, style.chorus));
  const bridge = split(pick(random, style.bridge));
  const lead = pick(random, style.leads);
  const together = pick(random, style.choruses);
  const verseTune = writeTune(random, [...verse, ...verse], style.rhythms, 8);
  const chorusTune = writeTune(random, chorus, style.rhythms, 11);
  /** A player keeps to one job at a time, so an instrument that sings the tune leaves its chords. */
  const without = (players: Players, singing: InstrumentKey[]) => Object.fromEntries(Object.entries(players).filter(([name]) => name === "piano" || !singing.includes(name as InstrumentKey))) as Players;

  section(split(pick(random, style.intro)), 1, soft, null);
  sing(verseTune, section([...verse, ...verse], 2.5, without(middle, [lead]), beat, { fill: true }), [lead], 78);
  sing(chorusTune, section(chorus, 4, without(full, together), beat, { big: true }), together, 86);
  const other = pick(random, style.leads.filter((name) => name !== lead));
  const between = section(bridge, 2, without(soft, [other]), random() < 0.5 ? lift : null, { fill: true });
  sing(writeTune(random, bridge, style.rhythms, 9), between, [other], 74);
  sing(chorusTune, section(chorus, 5, without({ ...middle, ...full }, together), beat, { big: true }), together, 90);
  return score;
}
