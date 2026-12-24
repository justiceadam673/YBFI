/**
 * The instruments of the song generator. design/songs/band.py records them into public/audio/band, one file each: a
 * click, then every recorded note in a slot of its own. That script reads this list, so run it after a change here.
 */
export interface Instrument {
  /** The lowest recorded note, the distance between recorded notes and how many there are. */
  low: number;
  step: number;
  count: number;
  /** Seconds between two recorded notes, and how long a key is held in that time. */
  slot: number;
  held: number;
  /** Seconds in which a note dies away after its end. */
  release: number;
  /** How it sits in the mix: loudness in dB, share of echo, and left (-1) to right (1). */
  loud: number;
  echo: number;
  side: number;
}

const instrument = (low: number, step: number, count: number, slot: number, held: number, release: number, loud: number, echo: number, side: number): Instrument => ({ low, step, count, slot, held, release, loud, echo, side });

export const BAND = {
  piano: instrument(33, 4, 14, 3.4, 3.2, 0.25, -21, 0.28, -0.1),
  rhodes: instrument(48, 5, 8, 2.6, 2.4, 0.2, -23, 0.3, 0.1),
  organ: instrument(48, 5, 7, 4.9, 4.6, 0.1, -29, 0.3, 0.15),
  pad: instrument(42, 5, 6, 5.2, 4.6, 0.5, -28, 0.45, 0),
  halo: instrument(42, 5, 6, 5.2, 4.6, 0.5, -31, 0.6, 0),
  strings: instrument(42, 5, 9, 5, 4.6, 0.3, -25, 0.45, 0.1),
  choir: instrument(42, 5, 9, 5, 4.6, 0.35, -26, 0.6, 0),
  oohs: instrument(54, 5, 6, 5, 4.6, 0.35, -26, 0.55, 0.1),
  bass: instrument(26, 4, 8, 4.6, 4.4, 0.08, -20, 0, 0),
  nylon: instrument(54, 4, 9, 1.8, 1.6, 0.2, -23, 0.3, 0.3),
  guitar: instrument(42, 4, 11, 1.8, 1.6, 0.12, -25, 0.2, 0.35),
  kalimba: instrument(59, 5, 7, 1.6, 1.4, 0.3, -21.5, 0.35, -0.25),
  marimba: instrument(54, 5, 8, 1.2, 1, 0.3, -22, 0.3, 0.2),
  harp: instrument(42, 5, 10, 2.4, 2.2, 0.5, -23, 0.45, -0.25),
  box: instrument(66, 5, 6, 2.2, 2, 0.5, -27, 0.5, 0.3),
  flute: instrument(64, 4, 8, 4.4, 4.2, 0.12, -24.5, 0.5, 0.05),
  violin: instrument(58, 4, 8, 4.4, 4.2, 0.15, -25, 0.5, -0.05),
  cello: instrument(36, 5, 8, 4.7, 4.5, 0.2, -24, 0.45, 0.1),
  horn: instrument(43, 4, 9, 4.4, 4.2, 0.15, -24, 0.55, -0.15),
  trumpet: instrument(55, 4, 8, 4.4, 4.2, 0.12, -26, 0.4, 0.1),
  brass: instrument(54, 5, 6, 1.8, 1.6, 0.12, -25, 0.4, 0),
} satisfies Record<string, Instrument>;

/** The drums share one file. Each has a slot, in this order. Their loudness is that of their peaks. */
export const DRUM_SLOT = 2;
const drum = (loud: number, echo: number, side: number) => ({ loud, echo, side });
export const DRUMS = {
  kick: drum(-19, 0, 0),
  snare: drum(-24, 0.25, 0),
  clap: drum(-25, 0.3, 0.05),
  hat: drum(-36, 0.05, 0.3),
  open: drum(-36, 0.1, 0.3),
  crash: drum(-30, 0.4, -0.2),
  shaker: drum(-36, 0.1, -0.4),
  conga: drum(-30, 0.2, -0.45),
  low: drum(-30, 0.2, 0.45),
  rim: drum(-31, 0.35, 0.1),
  tom1: drum(-25, 0.25, -0.2),
  tom2: drum(-24, 0.25, 0),
  tom3: drum(-22, 0.3, 0.2),
  tamb: drum(-35, 0.15, 0.4),
};

export type InstrumentKey = keyof typeof BAND;
export type DrumKey = keyof typeof DRUMS;
