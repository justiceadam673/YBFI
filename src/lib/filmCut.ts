/** Finds where to cut a recording, and how loud it is. Works on plain samples, so it can be tested without a browser. */

/** How often the loudness of a clip is measured for the moving flames. */
export const LEVELS_A_SECOND = 20;
const WINDOW_SECONDS = 0.05;
/** A breath between two sentences is at least about this long. */
const PAUSE_WINDOWS = 6;

const loudness = (samples: Float32Array, from: number, to: number) => {
  let sum = 0;
  for (let i = from; i < to; i += 1) sum += samples[i] * samples[i];
  return Math.sqrt(sum / Math.max(1, to - from));
};

/** The second in the middle of the first real pause between `from` and `to`: one about as quiet as it gets there. */
export function pauseBetween(samples: Float32Array, rate: number, from: number, to: number) {
  const step = Math.round(rate * WINDOW_SECONDS);
  const first = Math.max(0, Math.floor((from * rate) / step));
  const last = Math.min(Math.floor(samples.length / step), Math.ceil((to * rate) / step));
  const levels = Array.from({ length: Math.max(0, last - first) }, (_, i) => loudness(samples, (first + i) * step, (first + i + 1) * step));
  if (levels.length <= PAUSE_WINDOWS) return Math.min((from + to) / 2, samples.length / rate);
  const quiet = levels.slice(0, levels.length - PAUSE_WINDOWS + 1).map((_, i) => levels.slice(i, i + PAUSE_WINDOWS).reduce((all, level) => all + level, 0));
  const best = quiet.findIndex((level) => level <= Math.min(...quiet) * 1.5);
  return ((first + best + PAUSE_WINDOWS / 2) * step) / rate;
}

/**
 * Cuts a clip of about `seconds` out of samples that start `lead` seconds too early and run on after it, so that no
 * word is cut in two. Gives the second at which it begins too.
 */
export function cutAtPauses(samples: Float32Array, rate: number, lead: number, seconds: number, longest: number) {
  const all = samples.length / rate;
  const from = lead > 0 ? pauseBetween(samples, rate, 0, Math.min(lead * 1.6, all / 3)) : 0;
  const wanted = lead + seconds;
  const to = all > wanted + 0.3 ? pauseBetween(samples, rate, Math.max(from + 1, wanted - 1), Math.min(all, from + longest)) : all;
  return { from, samples: samples.slice(Math.round(from * rate), Math.round(to * rate)) };
}

/** Loudness from 0 to 1, LEVELS_A_SECOND times a second, where 1 is as loud as the clip usually gets. */
export function levelsOf(samples: Float32Array, rate: number) {
  const step = rate / LEVELS_A_SECOND;
  const levels = new Float32Array(Math.floor(samples.length / step)).map((_, i) => loudness(samples, Math.floor(i * step), Math.floor((i + 1) * step)));
  const loud = [...levels].sort((a, b) => a - b)[Math.floor(levels.length * 0.95)] || 1;
  return levels.map((level) => Math.min(1, level / loud));
}

/** What to multiply the samples by to reach the wanted loudness while someone speaks. Pauses do not count. */
export function gainTo(samples: Float32Array, rate: number, wanted: number) {
  const step = Math.round(rate * 0.1);
  const levels = Array.from({ length: Math.floor(samples.length / step) }, (_, i) => loudness(samples, i * step, (i + 1) * step));
  const loudest = Math.max(0, ...levels);
  const spoken = levels.filter((level) => level > loudest * 0.15);
  if (!spoken.length || loudest < 1e-4) return 1;
  const usual = Math.sqrt(spoken.reduce((sum, level) => sum + level * level, 0) / spoken.length);
  return Math.min(30, wanted / usual);
}
