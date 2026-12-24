import { BAND, DRUM_SLOT, DRUMS, type DrumKey, type InstrumentKey } from "./band.ts";
import type { Score, ScoreNote } from "./compose.ts";

/** The instruments are recorded at this rate, and a new song is put together at it. */
export const BAND_RATE = 32_000;
/** Seconds from the click of a recording to its first note. */
const BAND_START = 0.1;
/** Seconds in which the last notes ring out after the last bar. */
export const RING = 4;

/** A decoder may add a little silence at the front of an MP3, so the click tells where the recording begins. */
export function afterClick(samples: Float32Array) {
  const end = Math.round(BAND_RATE * 0.15);
  let peak = 0;
  for (let i = 0; i < end; i += 1) peak = Math.max(peak, Math.abs(samples[i]));
  const click = samples.findIndex((sample) => Math.abs(sample) > peak * 0.5);
  return samples.subarray(Math.max(0, click) + Math.round(BAND_START * BAND_RATE));
}

/** Adds one note to a layer: the nearest recorded note, played a little faster or slower to reach the pitch. */
function addNote(into: Float32Array, samples: Float32Array, at: number, slotAt: number, slot: number, speed: number, seconds: number, release: number, gain: number) {
  const first = Math.round(at * BAND_RATE);
  const whole = Math.floor((slot * BAND_RATE - 2) / speed);
  const fade = Math.round(release * BAND_RATE);
  const length = Math.min(whole, Math.round(seconds * BAND_RATE) + fade, into.length - first);
  for (let i = 0; i < length; i += 1) {
    const place = slotAt * BAND_RATE + i * speed;
    const n = Math.floor(place);
    if (n + 1 >= samples.length) return;
    const left = length - i;
    into[first + i] += (samples[n] + (samples[n + 1] - samples[n]) * (place - n)) * gain * (left < fade ? left / fade : 1);
  }
}

const touch = (note: ScoreNote) => (note.loud / 92) ** 1.6;

function playLayer(name: string, notes: ScoreNote[], beat: number, samples: Float32Array, length: number) {
  const layer = new Float32Array(length);
  if (name in DRUMS) {
    const slot = Object.keys(DRUMS).indexOf(name);
    for (const note of notes) addNote(layer, samples, note.at * beat, slot * DRUM_SLOT, DRUM_SLOT, 1, DRUM_SLOT, 0.05, touch(note));
    return layer;
  }
  const { low, step, count, slot, release } = BAND[name as InstrumentKey];
  for (const note of notes) {
    const n = Math.max(0, Math.min(count - 1, Math.round((note.pitch - low) / step)));
    addNote(layer, samples, note.at * beat, n * slot, slot, 2 ** ((note.pitch - low - n * step) / 12), note.length * beat, release, touch(note));
  }
  return layer;
}

/** How much a layer has to be turned up to sit at its place in the mix, whatever it plays. */
function levelOf(layer: Float32Array, name: string) {
  let peak = 0;
  for (const sample of layer) peak = Math.max(peak, Math.abs(sample));
  if (!peak) return 0;
  if (name in DRUMS) return 10 ** ((DRUMS[name as DrumKey].loud + 13) / 20) / (peak * 0.8);
  let sum = 0;
  let heard = 0;
  for (const sample of layer) {
    if (Math.abs(sample) < peak * 0.05) continue;
    sum += sample * sample;
    heard += 1;
  }
  return 10 ** (BAND[name as InstrumentKey].loud / 20) / Math.sqrt(sum / heard);
}

export interface Mix {
  left: Float32Array;
  right: Float32Array;
  /** What goes into the echo. */
  echo: Float32Array;
}

/** Plays a score with the recorded band. `rest` is awaited after every layer, so that the page stays alive. */
export async function mixScore(score: Score, recordings: Map<string, Float32Array>, rest: () => Promise<unknown> = async () => undefined): Promise<Mix> {
  const beat = 60 / score.bpm;
  const length = Math.round((score.bars * 4 * beat + RING) * BAND_RATE);
  const mix: Mix = { left: new Float32Array(length), right: new Float32Array(length), echo: new Float32Array(length) };

  // Everything steps back for a moment at each kick, which gives the song its pulse.
  const duck = new Float32Array(length).fill(1);
  const thump = Float32Array.from({ length: 0.28 * BAND_RATE }, (_, i) => {
    const t = i / BAND_RATE;
    return Math.sin(2 * Math.PI * (48 * t + (110 / 28) * (1 - Math.exp(-28 * t)))) * Math.exp(-t * 13) * 0.3;
  });
  for (const { at, loud } of score.layers.kick ?? []) {
    const first = Math.round(at * beat * BAND_RATE);
    const hard = (loud / 127) ** 1.5;
    for (let i = 0; i < 0.3 * BAND_RATE && first + i < length; i += 1) {
      duck[first + i] = Math.min(duck[first + i], 1 - 0.3 * Math.exp((-14 * i) / BAND_RATE));
      if (i >= thump.length) continue;
      mix.left[first + i] += thump[i] * hard;
      mix.right[first + i] += thump[i] * hard;
    }
  }

  for (const [name, notes] of Object.entries(score.layers)) {
    const isDrum = name in DRUMS;
    const layer = playLayer(name, notes, beat, recordings.get(isDrum ? "drums" : name)!, length);
    const { side, echo } = isDrum ? DRUMS[name as DrumKey] : BAND[name as InstrumentKey];
    const gain = levelOf(layer, name);
    const left = 1 - Math.max(0, side);
    const right = 1 + Math.min(0, side);
    for (let i = 0; i < length; i += 1) {
      const sample = layer[i] * gain * (isDrum ? 1 : duck[i]);
      mix.left[i] += sample * left;
      mix.right[i] += sample * right;
      mix.echo[i] += sample * echo;
    }
    await rest();
  }

  // A rush of wind leads into each big part.
  for (const bar of score.swells) {
    const end = Math.round(bar * 4 * beat * BAND_RATE);
    const rush = Math.min(end, 1.6 * BAND_RATE);
    let soft = 0;
    for (let i = 0; i < rush; i += 1) {
      const rise = i / rush;
      soft += (Math.random() * 2 - 1 - soft) * (0.1 + rise * 0.6);
      const sample = soft * rise ** 3 * 0.06;
      mix.left[end - rush + i] += sample;
      mix.right[end - rush + i] += sample;
      mix.echo[end - rush + i] += sample;
    }
  }
  return mix;
}
