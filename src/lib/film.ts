/**
 * What a ministry video is made of, and how its parts are laid out in time.
 * The browser makes the whole video itself: filmDraw.ts draws it, filmSound.ts mixes it and filmExport.ts saves it.
 */
export const FILM_FORMATS = [
  { key: "story", label: "Reel or status", width: 1080, height: 1920 },
  { key: "portrait", label: "Tall post", width: 1080, height: 1350 },
  { key: "square", label: "Square post", width: 1080, height: 1080 },
  { key: "wide", label: "YouTube", width: 1920, height: 1080 },
] as const;

/** Original songs, made by design/songs/make.py. A song starts again after its last bar. */
export const SONGS = [
  { key: "rise-and-build", label: "Rise and Build", mood: "Highlife, warm and glad", bpm: 96, bars: 32 },
  { key: "holy-ground", label: "Holy Ground", mood: "Slow worship with piano and choir", bpm: 72, bars: 28 },
  { key: "living-flame", label: "Living Flame", mood: "Afro praise, full of energy", bpm: 108, bars: 32 },
  { key: "still-waters", label: "Still Waters", mood: "Quiet, for prayer and reflection", bpm: 60, bars: 20 },
  { key: "generations", label: "Generations", mood: "Big and bold, like a film", bpm: 88, bars: 28 },
  { key: "morning-joy", label: "Morning Joy", mood: "Light, with guitar and claps", bpm: 104, bars: 28 },
] as const;

/** `under` is how much of the song is left while the pastor speaks. */
export const SONG_LEVELS = [
  { key: "soft", label: "Soft", under: 0.2 },
  { key: "normal", label: "Normal", under: 0.3 },
  { key: "strong", label: "Strong", under: 0.45 },
] as const;

export type FilmFormat = (typeof FILM_FORMATS)[number]["key"];
export type SongKey = (typeof SONGS)[number]["key"] | "own" | "new" | "none";
export type SongLevel = (typeof SONG_LEVELS)[number]["key"];

/** The whole video, and what is spoken in it, stays under this. Longer ones are too heavy for phones. */
export const MAX_FILM_SECONDS = 180;
export const MAX_PHOTOS = 30;
export const MAX_CLIPS = 6;
export const MIN_CLIP_SECONDS = 5;
export const MAX_CLIP_SECONDS = 60;
/** Read before and after a clip, so that it can begin and end at a pause. */
export const CLIP_LEAD = 1.2;
export const CLIP_TAIL = 5;

export interface FilmPhoto {
  id: string;
  /** Width divided by height. */
  ratio: number;
  /** The point that stays in view, from 0 to 1. */
  focus: { x: number; y: number };
  words: string;
}

/** Words that are spoken, with the second in the clip where they begin. */
export type Line = { at: number; text: string };

export interface FilmClip {
  id: string;
  title: string;
  speaker: string;
  seconds: number;
  lines: Line[];
}

export interface FilmPlan {
  title: string;
  subtitle: string;
  ending: string;
  photos: FilmPhoto[];
  clips: FilmClip[];
  /** Seconds in one bar of the song. Pictures change on the first beat of a bar. */
  bar: number;
}

export type Look = "full" | "card" | "flame";
export type Tint = "blue" | "gold" | "sky" | "night";
export type Entrance = "flame" | "push" | "side";

interface Base {
  start: number;
  /** When the next scene covers this one. */
  end: number;
  tint: Tint;
  entrance: Entrance;
}
export type Scene =
  | (Base & { kind: "opening"; photo: FilmPhoto | null; title: string; subtitle: string })
  | (Base & { kind: "photo"; photo: FilmPhoto | null; look: Look; words: string })
  | (Base & { kind: "voice"; photo: FilmPhoto | null; look: Look; clip: number })
  | (Base & { kind: "ending"; photo: FilmPhoto | null; words: string });

export interface Film {
  seconds: number;
  scenes: Scene[];
  /** When each clip starts to speak. */
  voices: { clip: number; start: number; end: number }[];
}

const TINTS: Tint[] = ["blue", "gold", "night", "sky"];
const LOOKS: Look[] = ["full", "card", "flame"];
const MOMENT_LOOKS: Look[] = ["card", "full", "flame"];

/** How long a picture is shown, in bars that come near this many seconds. */
const PICTURE_SECONDS = 4.6;
/** The name of the message comes first, then the pastor speaks. */
const VOICE_WAIT = 1.7;
const VOICE_REST = 0.9;

const barsFor = (seconds: number, bar: number) => Math.max(1, Math.ceil(seconds / bar - 0.05));

/**
 * Lays the film out. Pictures with words get a moment of their own, and the other pictures play behind the voice.
 * The moments are spread between the clips, in the order in which the pictures were added.
 */
export function layOut(plan: FilmPlan): Film {
  const { photos, clips, bar } = plan;
  const worded = photos.filter((photo) => photo.words.trim());
  const plain = photos.filter((photo) => !photo.words.trim());
  // The opening shows the first picture, so without words it need not come straight back.
  const own = clips.length ? worded : photos.length > 1 && !photos[0].words.trim() ? photos.slice(1) : photos;
  const behind = plain.length ? [...plain.slice(1), plain[0]] : photos;
  const scenes: Scene[] = [];
  const voices: Film["voices"] = [];
  let now = 0;
  let shown = 0;
  let moments = 0;
  let next = 0;
  const push = (scene: object, bars: number) => {
    scenes.push({ ...scene, start: now, end: now + bars * bar } as Scene);
    now += bars * bar;
  };

  push({ kind: "opening", photo: photos[0] ?? null, title: plan.title.trim(), subtitle: plan.subtitle.trim(), tint: "blue", entrance: "push" }, barsFor(8, bar));

  const pictureBars = Math.max(1, Math.round(PICTURE_SECONDS / bar));
  const moment = (photo: FilmPhoto) => {
    push({ kind: "photo", photo, words: photo.words.trim(), look: MOMENT_LOOKS[moments % 3], tint: TINTS[(shown + 1) % 4], entrance: shown % 2 ? "side" : "push" }, pictureBars);
    shown += 1;
    moments += 1;
  };

  clips.forEach((clip, index) => {
    const start = now;
    const bars = barsFor(VOICE_WAIT + clip.seconds + VOICE_REST, bar);
    const parts = Math.max(1, Math.round(bars / pictureBars));
    for (let part = 0; part < parts; part += 1) {
      const from = Math.round((part * bars) / parts);
      const to = Math.round(((part + 1) * bars) / parts);
      push(
        { kind: "voice", clip: index, photo: behind.length ? behind[next % behind.length] : null, look: LOOKS[shown % 3], tint: TINTS[shown % 4], entrance: part === 0 ? "flame" : shown % 2 ? "side" : "push" },
        to - from,
      );
      next += 1;
      shown += 1;
    }
    voices.push({ clip: index, start: start + VOICE_WAIT, end: start + VOICE_WAIT + clip.seconds });
    // The last clip is followed by all that is left.
    const upTo = Math.round(((index + 1) * own.length) / clips.length);
    own.slice(Math.round((index * own.length) / clips.length), upTo).forEach(moment);
  });
  if (!clips.length) own.forEach(moment);

  push({ kind: "ending", photo: photos.at(-1) ?? null, words: plan.ending.trim(), tint: "blue", entrance: "flame" }, barsFor(6.5, bar));
  return { seconds: now, scenes, voices };
}

/** The length of one bar of a song in seconds. A song of the team's own has no known beat. */
export const barOf = (song: SongKey) => {
  const found = SONGS.find((item) => item.key === song);
  return found ? 240 / found.bpm : 2.5;
};

const LINE_CHARS = 46;

/** Cuts a text into pieces short enough to show one at a time, where possible at the end of a sentence or at a comma. */
export function cutLines(text: string, longest = LINE_CHARS): string[] {
  return text.split("\n").flatMap((paragraph) => {
    const lines: string[] = [];
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const longer = line ? `${line} ${word}` : word;
      const pause = /[.!?]["”’]?$/.test(line) || (line.length > longest * 0.5 && /[,;:]$/.test(line));
      if (line && (longer.length > longest || pause)) {
        lines.push(line);
        line = word;
      } else line = longer;
    }
    if (line) lines.push(line);
    return lines;
  });
}

/**
 * Gives each piece of a text its time. Where only the wording was changed the known times stay. Otherwise longer
 * pieces get more time, over the whole clip.
 */
export function timeLines(text: string, seconds: number, known: Line[] = []): Line[] {
  const written = text.split("\n").map((line) => line.trim()).filter(Boolean);
  if (known.length && written.length === known.length) return written.map((line, i) => ({ at: known[i].at, text: line }));
  const lines = cutLines(text);
  const weights = lines.map((line) => line.length + 8);
  const all = weights.reduce((sum, weight) => sum + weight, 0);
  let before = 0;
  return lines.map((line, i) => {
    const at = (before / all) * seconds;
    before += weights[i];
    return { at: Math.round(at * 100) / 100, text: line };
  });
}

/** Joins single words with their times into lines, starting a new one where the speaker pauses. */
export function linesFromWords(words: Line[]): Line[] {
  const lines: Line[] = [];
  let last = -Infinity;
  for (const word of words) {
    const open = lines.at(-1);
    const text = word.text.trim();
    if (!text) continue;
    if (!open || open.text.length + text.length + 1 > LINE_CHARS || /[.!?]["”’]?$/.test(open.text) || word.at - last > 1.4) lines.push({ at: word.at, text });
    else open.text += ` ${text}`;
    last = word.at;
  }
  return lines;
}

/** The line to show at this second of the clip, and when it goes. */
export function lineAt(clip: Pick<FilmClip, "lines" | "seconds">, at: number) {
  const index = clip.lines.findLastIndex((line) => line.at <= at);
  if (index < 0) return null;
  return { index, ...clip.lines[index], until: clip.lines[index + 1]?.at ?? clip.seconds + 0.5 };
}
