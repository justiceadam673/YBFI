"""
Records the instruments of the song generator into public/audio/band, from the FluidR3 sound font (MIT licence).

    apt install fluidsynth fluid-soundfont-gm ffmpeg && pip install mido numpy scipy
    python design/songs/band.py

The notes and slots of each instrument are in src/lib/band.ts, which Node reads for this script.
"""
import json, os, subprocess, tempfile
from concurrent.futures import ThreadPoolExecutor
import mido, numpy as np
from make import DRUMS, SF, SOUNDS, SR, TICKS, equal

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "../../public/audio/band")
RATE = 32000
# The first slot begins this long after the click, as BAND_START in src/lib/songMix.ts says.
START = .1

def record(name, program, notes, slot, held, low, high, channel):
    """Plays the notes one by one, and saves them as one file behind a click."""
    midi, track = mido.MidiFile(ticks_per_beat=TICKS), mido.MidiTrack()
    midi.tracks.append(track)
    if channel == 0: track.append(mido.Message("program_change", program=program, channel=0))
    ticks = lambda seconds: round(seconds * 2 * TICKS)
    for note in notes:
        track.append(mido.Message("note_on", note=note, velocity=92, channel=channel, time=0 if note == notes[0] and len(track) < 2 else ticks(slot - held)))
        track.append(mido.Message("note_off", note=note, velocity=0, channel=channel, time=ticks(held)))
    with tempfile.TemporaryDirectory() as folder:
        midi.save(folder + "/a.mid")
        subprocess.run(["fluidsynth", "-ni", "-q", "-g", "0.6", "-r", str(SR), "-R", "0", "-C", "0", "-O", "float", "-T", "wav", "-F", folder + "/a.wav", SF, folder + "/a.mid"], check=True, capture_output=True)
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", folder + "/a.wav", "-f", "f32le", "-ac", "2", "-"], capture_output=True, check=True).stdout
    sound = equal(np.frombuffer(raw, np.float32).reshape(-1, 2), low, high).mean(1)
    size, whole = int(slot * SR), np.zeros(int((START + slot * len(notes) + .1) * SR), np.float32)
    for i in range(len(notes)):
        part = sound[i * size:(i + 1) * size].copy()
        if channel == 0:
            loud = np.sqrt((part[: int(min(held, 1.2) * SR)] ** 2).mean())
            part *= .1 / max(loud, 1e-6)
        else:
            part *= .8 / max(np.abs(part).max(), 1e-6)
        part[-480:] *= np.linspace(1, 0, len(part[-480:]))
        at = int(START * SR) + i * size
        whole[at:at + len(part)] = part
    whole = np.tanh(whole * .9) / .9
    whole[:24] = .95
    os.makedirs(OUT, exist_ok=True)
    path = f"{OUT}/{name}.mp3"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-ar", str(RATE), "-c:a", "libmp3lame", "-b:a", "64k", "-map_metadata", "-1", path], input=whole.tobytes(), check=True)
    return name, os.path.getsize(path) // 1024

if __name__ == "__main__":
    read = "import('./src/lib/band.ts').then((b) => console.log(JSON.stringify([b.BAND, Object.keys(b.DRUMS), b.DRUM_SLOT])))"
    band, drums, slot = json.loads(subprocess.run(["node", "-e", read], cwd=os.path.join(HERE, "../.."), check=True, capture_output=True, text=True).stdout)
    jobs = [(name, SOUNDS[name][0], [i["low"] + n * i["step"] for n in range(i["count"])], i["slot"], i["held"], *SOUNDS[name][4:], 0) for name, i in band.items()]
    jobs.append(("drums", 0, [DRUMS[d][0] for d in drums], slot, .3, 30, None, 9))
    with ThreadPoolExecutor(4) as pool:
        for name, size in pool.map(lambda job: record(*job), jobs): print(name, size, "KB")
