import { CLIP_LEAD, CLIP_TAIL, type Film, MAX_CLIP_SECONDS, MAX_FILM_SECONDS, SONGS, type SongKey } from "@/lib/film";
import { cutAtPauses, gainTo, levelsOf } from "@/lib/filmCut";

/** Prepares the voices and mixes them with the song. All of it happens in the browser. */
export const SOUND_RATE = 48_000;
/** The voice is this loud on average, a little louder than speech on Instagram usually is. */
const VOICE_LOUDNESS = 0.15;
const SONG_LOUDNESS = 0.11;
const FADE_OUT = 2.4;

export interface Voice {
  sound: AudioBuffer;
  seconds: number;
  levels: Float32Array;
  /** Where in the fetched sound the clip begins. */
  from: number;
}

/** The song, and the second at which it starts again. */
export type SongSound = { sound: AudioBuffer; loop: number; gain: number };

const decode = (bytes: ArrayBuffer) => new OfflineAudioContext(2, 1, SOUND_RATE).decodeAudioData(bytes);

const toMono = (buffer: AudioBuffer) => {
  const left = buffer.getChannelData(0);
  if (buffer.numberOfChannels === 1) return left;
  const right = buffer.getChannelData(1);
  return left.map((sample, i) => (sample + right[i]) / 2);
};

/** The echo of a large hall. */
export const hall = (ctx: BaseAudioContext, seconds: number) => {
  const echo = ctx.createBuffer(2, Math.round(seconds * SOUND_RATE), SOUND_RATE);
  for (let channel = 0; channel < 2; channel += 1) {
    const data = echo.getChannelData(channel);
    for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * Math.exp((-6 * i) / data.length);
  }
  return echo;
};

const filter = (ctx: BaseAudioContext, type: BiquadFilterType, frequency: number, gain = 0) =>
  new BiquadFilterNode(ctx, { type, frequency, gain, Q: 0.7 });

/** Cuts the clip at pauses and makes a recording from a hall or a phone sound clear and even. */
async function polish(recording: AudioBuffer, lead: number, seconds: number): Promise<Voice> {
  const raw = toMono(recording);
  if (raw.length < SOUND_RATE) throw new Error("There is no sound at this point of the recording.");
  const { from, samples } = cutAtPauses(raw, SOUND_RATE, lead, seconds, MAX_CLIP_SECONDS + 3);
  const ctx = new OfflineAudioContext(2, samples.length + SOUND_RATE, SOUND_RATE);
  const buffer = ctx.createBuffer(1, samples.length, SOUND_RATE);
  const before = gainTo(samples, SOUND_RATE, VOICE_LOUDNESS);
  buffer.getChannelData(0).set(samples.map((sample) => sample * before));
  const source = new AudioBufferSourceNode(ctx, { buffer });
  const press = new DynamicsCompressorNode(ctx, { threshold: -26, ratio: 3.5, attack: 0.005, release: 0.18, knee: 10 });
  const edges = new GainNode(ctx, { gain: 0 });
  const length = samples.length / SOUND_RATE;
  edges.gain.setValueAtTime(0, 0);
  edges.gain.linearRampToValueAtTime(1, 0.06);
  edges.gain.setValueAtTime(1, length - 0.15);
  edges.gain.linearRampToValueAtTime(0, length);
  source.connect(edges).connect(filter(ctx, "highpass", 85)).connect(filter(ctx, "peaking", 260, -2)).connect(filter(ctx, "highshelf", 3200, 3)).connect(press).connect(ctx.destination);
  press.connect(filter(ctx, "highpass", 300)).connect(new ConvolverNode(ctx, { buffer: hall(ctx, 1.8) })).connect(new GainNode(ctx, { gain: 0.16 })).connect(ctx.destination);
  source.start();
  const sound = await ctx.startRendering();
  // The compressor changes the loudness in its own way, so it is set at the end.
  const after = gainTo(sound.getChannelData(0), SOUND_RATE, VOICE_LOUDNESS);
  for (let channel = 0; channel < 2; channel += 1) {
    const data = sound.getChannelData(channel);
    for (let i = 0; i < data.length; i += 1) data[i] *= after;
  }
  return { sound, seconds: length, levels: levelsOf(samples, SOUND_RATE), from };
}

/** A clip of a message on the site. The server sends only this part of the recording. */
export async function voiceFromMessage(message: string, at: number, seconds: number): Promise<Voice> {
  const from = Math.max(0, at - CLIP_LEAD);
  const response = await fetch(`/api/media/voice?${new URLSearchParams({ message, from: String(from), seconds: String(at - from + seconds + CLIP_TAIL) })}`).catch(() => {
    throw new Error("Could not reach the server. Check your internet connection.");
  });
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? "This part of the message could not be opened. Please try again.");
  return polish(await decode(await response.arrayBuffer()), at - from, seconds);
}

/** Without the newest browser parts a whole file has to be opened at once, and a long one would fill a phone's memory. */
const MAX_WHOLE_BYTES = 15 * 1024 * 1024;

/** Reads one part of a sound file, without opening the rest of it. */
async function readPart(file: Blob, from: number, seconds: number): Promise<AudioBuffer> {
  const { ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Output, WavOutputFormat } = await import("mediabunny");
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  const tooShort = () => new Error("The recording is shorter than that. Please choose an earlier point.");
  try {
    const track = await input.getPrimaryAudioTrack().catch(() => null);
    if (track && (await track.canDecode())) {
      const length = await track.computeDuration();
      if (from >= length - 1) throw tooShort();
      const target = new BufferTarget();
      const conversion = await Conversion.init({
        input,
        output: new Output({ format: new WavOutputFormat(), target }),
        trim: { start: from, end: Math.min(length, from + seconds) },
        video: { discard: true },
        audio: { numberOfChannels: 2, sampleRate: SOUND_RATE },
      });
      if (conversion.isValid) {
        await conversion.execute();
        return await decode(target.buffer!);
      }
    }
  } finally {
    input.dispose();
  }
  const unreadable = new Error("This file can't be read. Please choose an MP3.");
  if (file.size > MAX_WHOLE_BYTES) throw unreadable;
  const whole = await decode(await file.arrayBuffer()).catch(() => {
    throw unreadable;
  });
  if (from >= whole.duration - 1) throw tooShort();
  const start = Math.round(from * SOUND_RATE);
  const part = new AudioBuffer({ numberOfChannels: whole.numberOfChannels, sampleRate: SOUND_RATE, length: Math.min(whole.length - start, Math.round(seconds * SOUND_RATE)) });
  for (let channel = 0; channel < whole.numberOfChannels; channel += 1) part.copyToChannel(whole.getChannelData(channel).subarray(start, start + part.length), channel);
  return part;
}

/** A clip of a recording on the person's own device, such as one saved from Telegram. */
export async function voiceFromFile(file: Blob, at: number, seconds: number): Promise<Voice> {
  const from = Math.max(0, at - CLIP_LEAD);
  return polish(await readPart(file, from, at - from + seconds + CLIP_TAIL), at - from, seconds);
}

const songs = new Map<string, Promise<SongSound>>();

export const measure = (sound: AudioBuffer, loop: number): SongSound => ({ sound, loop, gain: Math.min(4, gainTo(sound.getChannelData(0), SOUND_RATE, SONG_LOUDNESS)) });

export const songAddress = (key: SongKey) => `/audio/songs/${key}.mp3`;

export function loadSong(key: SongKey): Promise<SongSound> {
  const known = songs.get(key);
  if (known) return known;
  const { bpm, bars } = SONGS.find((song) => song.key === key)!;
  const loading = fetch(songAddress(key))
    .then((response) => {
      if (!response.ok) throw new Error("not found");
      return response.arrayBuffer();
    })
    .then(decode)
    .then((sound) => measure(sound, (bars * 240) / bpm));
  songs.set(key, loading);
  return loading.catch(() => {
    songs.delete(key);
    throw new Error("The song could not be loaded. Check your internet connection.");
  });
}

/** A song of the team's own, from the second where they want it to begin. Only as much is read as a video can use. */
export async function songFromFile(file: Blob, from: number): Promise<SongSound> {
  const sound = await readPart(file, from, MAX_FILM_SECONDS + 2);
  if (sound.duration < 5) throw new Error("This leaves less than five seconds of the song. Please choose an earlier point.");
  return measure(sound, sound.duration);
}

/** Gets a song from a link. The server fetches it, and nothing is kept there. */
export async function songFromLink(link: string): Promise<File> {
  const answer = await fetch("/api/media/song", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ link }) }).catch(() => {
    throw new Error("Could not reach the server. Check your internet connection.");
  });
  if (!answer.ok) throw new Error((await answer.json().catch(() => null))?.error ?? "The song could not be loaded. Please try again.");
  const bytes = await answer.blob().catch(() => {
    throw new Error("The song stopped loading. It may be larger than the video maker can take. Please try again, or add it from your device.");
  });
  return new File([bytes], songName(link));
}

/** The last part of the address, when it says something. */
function songName(link: string) {
  const last = link.split(/[?#]/)[0].split("/").at(-1) ?? "";
  try {
    if (/\.[a-z\d]{2,4}$/i.test(last)) return decodeURIComponent(last);
  } catch {
    // The address has a % that stands for nothing.
  }
  return "Song from a link";
}

/** The whole sound of the film: the song, which steps back while the pastor speaks, and the voices. */
export async function mixFilm(film: Film, voices: Voice[], song: SongSound | null, under: number): Promise<AudioBuffer> {
  const length = Math.round(film.seconds * SOUND_RATE);
  const ctx = new OfflineAudioContext(2, length, SOUND_RATE);
  const master = new GainNode(ctx);
  master.gain.setValueAtTime(1, Math.max(0, film.seconds - FADE_OUT));
  master.gain.linearRampToValueAtTime(0, film.seconds);
  master.connect(ctx.destination);

  if (song) {
    const music = new GainNode(ctx, { gain: song.gain });
    music.gain.setValueAtTime(song.gain, 0);
    film.voices.forEach(({ start, end }, i) => {
      music.gain.setValueAtTime(song.gain, start - 0.7);
      music.gain.linearRampToValueAtTime(song.gain * under, start);
      music.gain.setValueAtTime(song.gain * under, end);
      // It is back before the next clip needs it to step aside again.
      music.gain.linearRampToValueAtTime(song.gain, Math.min(end + 1.1, (film.voices[i + 1]?.start ?? Infinity) - 0.75));
    });
    music.connect(master);
    for (let at = 0; at < film.seconds; at += song.loop) {
      const source = new AudioBufferSourceNode(ctx, { buffer: song.sound });
      source.connect(music);
      source.start(at);
    }
  }
  for (const { clip, start } of film.voices) {
    const source = new AudioBufferSourceNode(ctx, { buffer: voices[clip].sound });
    source.connect(master);
    source.start(start);
  }

  const mixed = await ctx.startRendering();
  for (let channel = 0; channel < 2; channel += 1) {
    const data = mixed.getChannelData(channel);
    // Peaks are rounded off instead of cut, so loud moments never crackle.
    for (let i = 0; i < data.length; i += 1) if (Math.abs(data[i]) > 0.6) data[i] = Math.sign(data[i]) * (0.6 + 0.36 * Math.tanh((Math.abs(data[i]) - 0.6) / 0.36));
  }
  return mixed;
}
