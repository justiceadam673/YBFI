import { type FilmParts, filmPainter } from "@/lib/filmDraw";
import { SOUND_RATE } from "@/lib/filmSound";

const FRAMES_A_SECOND = 30;
const PICTURE_BITS = 4_500_000;
const SOUND_BITS = 160_000;
/** Some phones can't write the full size, so a smaller one is tried after it. */
const SCALES = [1, 2 / 3];

const even = (size: number) => Math.round(size / 2) * 2;

export class FilmStopped extends Error {}

/** Makes sure that this browser can write sound, and says how. Some can't on their own. */
async function readySound() {
  const { canEncodeAudio, Quality } = await import("mediabunny");
  const quality = new Quality({ bitrate: SOUND_BITS });
  if (!(await canEncodeAudio("aac", { numberOfChannels: 2, sampleRate: SOUND_RATE, quality }))) (await import("@mediabunny/aac-encoder")).registerAacEncoder();
  return quality;
}

/** Writes a song as a sound file that can be played, kept and used again. */
export async function saveSound(sound: AudioBuffer, name: string): Promise<File> {
  const { AudioBufferSource, BufferTarget, Mp4OutputFormat, Output } = await import("mediabunny");
  const source = new AudioBufferSource({ codec: "aac", quality: await readySound() });
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat(), target });
  output.addAudioTrack(source);
  await output.start();
  for (let at = 0; at < sound.duration; at += 1) await source.add(piece(sound, at, 1));
  source.close();
  await output.finalize();
  return new File([target.buffer!], `${name}.m4a`, { type: "audio/mp4" });
}

/** Draws every frame and writes the MP4 file on this device. Nothing is uploaded. */
export async function saveFilm(parts: FilmParts, sound: AudioBuffer, size: { width: number; height: number }, onProgress: (share: number) => void, signal: AbortSignal): Promise<Blob> {
  const { AudioBufferSource, BufferTarget, canEncodeVideo, CanvasSource, Mp4OutputFormat, Output, Quality } = await import("mediabunny");
  const quality = new Quality({ bitrate: PICTURE_BITS });
  let canvas: HTMLCanvasElement | null = null;
  for (const scale of SCALES) {
    const width = even(size.width * scale);
    const height = even(size.height * scale);
    if (!canvas && typeof VideoEncoder !== "undefined" && (await canEncodeVideo("avc", { width, height, quality }))) canvas = Object.assign(document.createElement("canvas"), { width, height });
  }
  if (!canvas) throw new Error("This browser can't make videos. Please use the newest Chrome, Edge or Safari.");
  const soundQuality = await readySound();

  const output = new Output({ format: new Mp4OutputFormat(), target: new BufferTarget() });
  const pictures = new CanvasSource(canvas, { codec: "avc", quality });
  const sounds = new AudioBufferSource({ codec: "aac", quality: soundQuality });
  output.addVideoTrack(pictures, { frameRate: FRAMES_A_SECOND });
  output.addAudioTrack(sounds);
  const draw = filmPainter(canvas, size.width, size.height, parts);
  // A phone that goes to sleep stops the work.
  const awake = await navigator.wakeLock?.request("screen").catch(() => null);
  try {
    await output.start();
    const frames = Math.floor(parts.film.seconds * FRAMES_A_SECOND);
    let heard = 0;
    for (let frame = 0; frame < frames; frame += 1) {
      if (signal.aborted) throw new FilmStopped();
      const time = frame / FRAMES_A_SECOND;
      // The sound goes in second by second, next to its pictures, so neither has to wait in memory.
      if (time >= heard) {
        await sounds.add(piece(sound, heard, 1));
        heard += 1;
      }
      draw(time);
      await pictures.add(time, 1 / FRAMES_A_SECOND);
      if (frame % 10 === 0) {
        onProgress(frame / frames);
        await new Promise((resolve) => setTimeout(resolve));
      }
    }
    pictures.close();
    sounds.close();
    await output.finalize();
    onProgress(1);
    return new Blob([output.target.buffer!], { type: "video/mp4" });
  } catch (error) {
    await output.cancel().catch(() => undefined);
    throw error;
  } finally {
    await awake?.release().catch(() => undefined);
  }
}

function piece(sound: AudioBuffer, from: number, seconds: number) {
  const start = Math.round(from * SOUND_RATE);
  const length = Math.max(1, Math.min(Math.round(seconds * SOUND_RATE), sound.length - start));
  const part = new AudioBuffer({ numberOfChannels: 2, length, sampleRate: SOUND_RATE });
  for (let channel = 0; channel < 2; channel += 1) part.copyToChannel(sound.getChannelData(channel).subarray(start, start + length), channel);
  return part;
}
