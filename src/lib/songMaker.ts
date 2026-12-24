import { DRUMS } from "@/lib/band";
import { compose, type Feeling } from "@/lib/compose";
import { saveSound } from "@/lib/filmExport";
import { hall, measure, SOUND_RATE, type SongSound } from "@/lib/filmSound";
import { afterClick, BAND_RATE, mixScore, RING } from "@/lib/songMix";

/** What it takes to make a song again, note for note. */
export interface Recipe {
  feeling: Feeling;
  seed: number;
}

/** A song of the generator. It is written, played and mixed on the person's own device. */
export interface NewSong {
  recipe: Recipe;
  name: string;
  /** Seconds in one bar. */
  bar: number;
  sound: SongSound;
  file: File;
}

export const freshSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] >>> 4;

/** The recordings stay in the browser's own cache; only the ones that a song needs are opened. */
async function loadBand(names: string[]) {
  const loaded = await Promise.all(
    names.map(async (name) => {
      const response = await fetch(`/audio/band/${name}.mp3`);
      if (!response.ok) throw new Error(`No recording of ${name}`);
      const sound = await new OfflineAudioContext(1, 1, BAND_RATE).decodeAudioData(await response.arrayBuffer());
      return [name, afterClick(sound.getChannelData(0))] as const;
    })
  ).catch((error) => {
    console.error(error);
    throw new Error("The instruments could not be loaded. Check your internet connection.");
  });
  return new Map(loaded);
}

const LOUDEST = 0.85;
/** How much of the hall is heard next to the band. */
const HALL = 1.2;

export async function makeSong(recipe: Recipe): Promise<NewSong> {
  const score = compose(recipe.feeling, recipe.seed);
  const layers = Object.keys(score.layers);
  const band = await loadBand([...new Set(layers.map((name) => (name in DRUMS ? "drums" : name)))]);
  const mix = await mixScore(score, band, () => new Promise((resolve) => setTimeout(resolve)));

  const length = Math.ceil((mix.left.length / BAND_RATE) * SOUND_RATE);
  const ctx = new OfflineAudioContext(2, length, SOUND_RATE);
  const play = (channels: Float32Array[]) => {
    const buffer = ctx.createBuffer(channels.length, mix.left.length, BAND_RATE);
    channels.forEach((samples, i) => buffer.getChannelData(i).set(samples));
    const source = new AudioBufferSourceNode(ctx, { buffer });
    source.start();
    return source;
  };
  const seconds = length / SOUND_RATE;
  const ending = new GainNode(ctx);
  ending.gain.setValueAtTime(1, seconds - RING * 0.6);
  ending.gain.linearRampToValueAtTime(0, seconds);
  ending.connect(ctx.destination);
  play([mix.left, mix.right]).connect(ending);
  // The browser's own levelling makes a long echo almost silent, so it is levelled here.
  const echo = hall(ctx, 2.6);
  const strength = Math.sqrt(echo.getChannelData(0).reduce((sum, sample) => sum + sample * sample, 0));
  play([mix.echo])
    .connect(new BiquadFilterNode(ctx, { type: "highpass", frequency: 250 }))
    .connect(new BiquadFilterNode(ctx, { type: "lowpass", frequency: 6500 }))
    .connect(new ConvolverNode(ctx, { buffer: echo, disableNormalization: true }))
    .connect(new GainNode(ctx, { gain: HALL / strength }))
    .connect(ending);
  const sound = await ctx.startRendering();

  // Peaks are rounded off, and then the song is made loud.
  let peak = 0;
  const channels = [0, 1].map((channel) => sound.getChannelData(channel));
  for (const samples of channels)
    for (let i = 0; i < samples.length; i += 1) {
      samples[i] = Math.tanh(samples[i] * 1.5) / 1.5;
      peak = Math.max(peak, Math.abs(samples[i]));
    }
  for (const samples of channels) for (let i = 0; i < samples.length; i += 1) samples[i] *= LOUDEST / peak;

  const bar = 240 / score.bpm;
  return { recipe, name: score.name, bar, sound: measure(sound, score.bars * bar), file: await saveSound(sound, score.name) };
}
