"""
Writes the songs of the video maker (public/audio/songs). All of them are original.

    apt install fluidsynth fluid-soundfont-gm ffmpeg && pip install mido numpy scipy
    python design/songs/make.py [name ...]

Each song is a list of sections with chords, layers and tunes. FluidSynth plays every layer with the FluidR3 sound
font (MIT licence), and this file mixes them. A song lasts a whole number of bars and then rings out, so the video
maker can start it again at the end of the last bar. Its tempo and length are in SONGS in src/lib/film.ts.
"""
import os, random, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
import mido, numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

SF, SR, TICKS, TAIL = "/usr/share/sounds/sf2/FluidR3_GM.sf2", 48000, 480, 4.0
OUT = os.path.join(os.path.dirname(__file__), "../../public/audio/songs")

# Sound number, then how it sits in the mix: loudness in dB, echo, left/right, low cut, high cut.
SOUNDS = dict(
    piano=(0, -21, .28, -.1, 90, None), rhodes=(4, -23, .3, .1, 90, None), organ=(16, -29, .3, .15, 120, 6000),
    pad=(89, -28, .45, 0, 150, 5000), halo=(94, -31, .6, 0, 200, 7000), strings=(48, -25, .45, .1, 170, 9000),
    slow=(49, -26, .5, -.1, 150, 8000), choir=(52, -26, .6, 0, 200, 7000), oohs=(53, -26, .55, .1, 200, 7000),
    bass=(33, -20, 0, 0, 35, 3500), sub=(38, -21, 0, 0, 32, 1800), nylon=(24, -23, .3, .3, 120, None),
    guitar=(25, -25, .2, .35, 180, None), kalimba=(108, -21.5, .35, -.25, 250, None), marimba=(12, -22, .3, .2, 150, None),
    harp=(46, -23, .45, -.25, 120, None), box=(10, -27, .5, .3, 300, None), flute=(73, -24.5, .5, .05, 250, 9000),
    violin=(40, -25, .5, -.05, 200, 9000), cello=(42, -24, .45, .1, 70, 6000), brass=(61, -25, .4, 0, 200, 7500),
    horn=(60, -24, .55, -.15, 120, 6000), trumpet=(56, -26, .4, .1, 250, 8000), timpani=(47, -23, .5, 0, 40, 4000),
)
DRUMS = dict(
    kick=(36, -19, 0, 0, 35, 8000), snare=(38, -24, .25, 0, 120, None), clap=(39, -25, .3, .05, 300, None), hat=(42, -36, .05, .3, 4000, None),
    open=(46, -36, .1, .3, 4000, None), crash=(49, -30, .4, -.2, 500, None), shaker=(70, -36, .1, -.4, 3000, None),
    conga=(63, -30, .2, -.45, 120, None), low=(64, -30, .2, .45, 120, None), rim=(37, -31, .35, .1, 200, None),
    tom1=(48, -25, .25, -.2, 60, None), tom2=(45, -24, .25, 0, 60, None), tom3=(41, -22, .3, .2, 45, None), tamb=(54, -35, .15, .4, 3000, None),
)
SCALE = [0, 2, 4, 5, 7, 9, 11]
# Chords of a major key by step, as steps of the scale above the key note: the bass and three or four voices.
CHORDS = {
    "1": (0, [0, 2, 4]), "1add": (0, [0, 1, 4]), "2": (1, [1, 3, 5]), "3": (2, [2, 4, 6]), "4": (3, [3, 5, 0]), "4maj": (3, [3, 5, 0, 2]),
    "4add": (3, [3, 4, 0]), "5": (4, [4, 6, 1]), "5sus": (4, [4, 0, 1]), "6": (5, [5, 0, 2]), "6m7": (5, [5, 0, 2, 4]),
    "1/3": (2, [0, 2, 4]), "5/7": (6, [4, 6, 1]), "2m7": (1, [1, 3, 5, 0]),
}


class Song:
    """Notes are (tune) steps of the scale: 0 is the key note, 7 an octave above it, -1 the step below it."""

    def __init__(self, name, bpm, key, seed):
        self.name, self.bpm, self.key, self.bars, self.t, self.rng = name, bpm, key, 0, {}, random.Random(seed)
        self.voices, self.swells, self.chords = [60, 64, 67], [], []

    def pitch(self, step):
        return self.key + 12 * (step // 7) + SCALE[step % 7]

    def note(self, layer, at, pitch, length, loud, human=6):
        start = max(0, int(at * TICKS) + self.rng.randint(-human, human))
        self.t.setdefault(layer, []).append((start, max(20, int(length * TICKS)), int(pitch), max(1, min(127, int(loud + self.rng.randint(-5, 5))))))

    def tune(self, layer, bar, notes, loud, octave=0, upto=99):
        for at, step, length in notes:
            if at < upto:
                self.note(layer, bar * 4 + at, self.pitch(step) + 12 * octave, length * .95, loud, 4)

    def voicing(self, name):
        """The chord laid as near as possible to the one before, so the voices move smoothly."""
        root, steps = CHORDS[name]
        tones = [(self.key + SCALE[s]) % 12 for s in steps]
        middle, found, free = sum(self.voices) / len(self.voices), [], list(tones)
        for old in self.voices[: len(tones)] + [middle] * max(0, len(tones) - len(self.voices)):
            pitch, tone = min(((p, t) for t in free for p in range(54, 78) if p % 12 == t), key=lambda x: abs(x[0] - old) + abs(x[0] - 65) * .25)
            found.append(pitch)
            free.remove(tone)
        self.voices = sorted(found)
        bass = 36 + (self.key + SCALE[root % 7]) % 12
        return (bass - 12 if bass > 44 else bass), self.voices

    def section(self, chords, energy, **on):
        """Adds one bar for each chord. `energy` is 0 to 5; the layers named in `on` play."""
        first = self.bars
        for i, name in enumerate(chords.split()):
            bar, at = self.bars, self.bars * 4
            bass, v = self.voicing(name)
            top = v + [v[0] + 12]
            loud = 52 + energy * 6
            for layer, how in on.items():
                if layer in DRUMS or layer in ("beat", "fill"):
                    continue
                PLAY[how](self, layer, at, bass, v, top, loud, bar)
            if "beat" in on:
                BEATS[on["beat"]](self, at, energy, bar)
            if on.get("fill") and i == len(chords.split()) - 1:
                for n, (d, x) in enumerate((("tom1", 2.5), ("tom1", 3), ("tom2", 3.25), ("tom2", 3.5), ("tom3", 3.75))):
                    self.note("dr_" + d, at + x, DRUMS[d][0], .2, 78 + n * 7, 3)
            if on.get("crash") and i == 0:
                self.note("dr_crash", at, 49, 1, 92, 2)
            self.bars += 1
        if on.get("crash"):
            self.swells.append(first)
        return first


def hold(s, layer, at, bass, v, top, loud, bar):
    low = 12 if layer in ("pad", "halo", "cello") else 0
    for p in v:
        s.note(layer, at, p - low, 4.05, loud, 0)

def wide(s, layer, at, bass, v, top, loud, bar):
    for p in [v[0] - 12, *v, v[-1] + 0, v[0] + 12]:
        s.note(layer, at, p, 4.05, loud, 0)

def broken(s, layer, at, bass, v, top, loud, bar):
    s.note(layer, at, bass + 12, 3.8, loud)
    for i, n in enumerate([0, 2, 1, 3, 2, 1, 3, 2]):
        s.note(layer, at + i * .5, top[n % len(top)] + (12 if i == 3 and bar % 2 else 0), 1.3, loud - 4 + (7 if i % 4 == 0 else 0))

def slowly(s, layer, at, bass, v, top, loud, bar):
    s.note(layer, at, bass + 12, 3.9, loud)
    for i, (x, n) in enumerate(((0, 1), (1, 2), (2, 3), (3, 1 if bar % 2 else 2))):
        s.note(layer, at + x, top[n % len(top)], 2, loud - 6 + (5 if i == 0 else 0), 9)

def ripple(s, layer, at, bass, v, top, loud, bar):
    up = [v[0] - 12, *v, *[p + 12 for p in v]]
    path = up[:6] + up[4:2:-1] if bar % 2 == 0 else up[5::-1] + up[1:3]
    for i, p in enumerate(path[:8]):
        s.note(layer, at + i * .5, p, 1.6, loud - 6 + (6 if i == 0 else 0), 8)

def stab(s, layer, at, bass, v, top, loud, bar):
    for x, d in ((0, .9), (1.5, .4), (2.5, 1.2)):
        for p in top:
            s.note(layer, at + x, p, d, loud, 8)

def offbeat(s, layer, at, bass, v, top, loud, bar):
    for x in (.5, 1.5, 2.5, 3.5):
        for p in v:
            s.note(layer, at + x, p, .3, loud - 4, 6)

def picked(s, layer, at, bass, v, top, loud, bar):
    for x, n in ((0, 3), (.5, 2), (.75, 1), (1.25, 2), (1.75, 3), (2.25, 2), (2.5, 1), (3, 2), (3.25, 3), (3.75, 2)):
        s.note(layer, at + x, top[n % len(top)] + (12 if bar % 4 == 3 and x >= 3 else 0), .24, loud + (0 if x % 1 else 10), 5)

def strum(s, layer, at, bass, v, top, loud, bar):
    for x, d, k in ((0, 1.4, 6), (1.5, .4, -6), (2, .9, 2), (3, .4, -2), (3.5, .4, -8)):
        for i, p in enumerate([v[0] - 12, *top]):
            s.note(layer, at + x + i * .018, p, d, loud + k - 4, 3)

def drive(s, layer, at, bass, v, top, loud, bar):
    for i in range(8):
        s.note(layer, at + i * .5, top[(0, 1, 2, 1, 3, 1, 2, 1)[i] % len(top)], .42, loud + (9 if i % 4 == 0 else 0), 4)

def low(s, layer, at, bass, v, top, loud, bar):
    s.note(layer, at, bass, 3.8, loud, 3)

def walk(s, layer, at, bass, v, top, loud, bar):
    for x, d, up in ((0, 1.3, 0), (1.5, .4, 0), (2, .45, 7), (2.75, .2, 12), (3, .45, 0), (3.5, .4, 0)):
        s.note(layer, at + x, bass + up if bass + up < 53 else bass, d, loud + (14 if x == 0 else 2), 3)

def bounce(s, layer, at, bass, v, top, loud, bar):
    for x, d, up in ((0, .6, 0), (.75, .5, 0), (1.5, .4, 12), (2.25, .5, 0), (2.75, .3, 7), (3.25, .3, 12), (3.5, .4, 0)):
        s.note(layer, at + x, bass + up if bass + up < 55 else bass, d, loud + (14 if x == 0 else 4), 3)

def roll(s, layer, at, bass, v, top, loud, bar):
    s.note(layer, at, bass + 12, 1, loud + 18, 2)
    if bar % 4 == 3:
        for i in range(12):
            s.note(layer, at + 2.5 + i * .125, bass + 12, .2, loud - 14 + i * 4, 2)

PLAY = dict(hold=hold, wide=wide, broken=broken, slowly=slowly, ripple=ripple, stab=stab, offbeat=offbeat, picked=picked, strum=strum, drive=drive, low=low, walk=walk, bounce=bounce, roll=roll)


def hit(s, at, drum, xs, loud):
    for x in xs:
        s.note("dr_" + drum, at + x, DRUMS[drum][0], .2, loud, 3)

def highlife(s, at, e, bar):
    hit(s, at, "kick", (0, 1.5, 2.5) if bar % 2 else (0, 1.75, 2.5), 98)
    hit(s, at, "snare", (1, 3), 84 + e * 3)
    hit(s, at, "hat", [i * .5 for i in range(8)], 52)
    hit(s, at, "shaker", [i * .25 for i in range(16)], 46)
    hit(s, at, "conga", (.75, 2.25, 2.75, 3.75), 70); hit(s, at, "low", (1.5, 3.25), 70)
    if e >= 4: hit(s, at, "clap", (1, 3), 88); hit(s, at, "open", (3.5,), 54)

def afro(s, at, e, bar):
    hit(s, at, "kick", (0, 1.5, 2, 3.5) if bar % 2 else (0, 1.5, 3), 100)
    hit(s, at, "rim", (.75, 1.5, 2.5, 3), 80)
    hit(s, at, "shaker", [i * .25 for i in range(16)], 52); hit(s, at, "shaker", (.5, 1.5, 2.5, 3.5), 66)
    hit(s, at, "conga", (.75, 1.75, 2.75, 3.25), 72); hit(s, at, "low", (1.25, 3.75), 70)
    if e >= 3: hit(s, at, "snare", (1, 3), 74)
    if e >= 4: hit(s, at, "clap", (1, 3), 92); hit(s, at, "tamb", [i * .5 for i in range(8)], 60)

def ballad(s, at, e, bar):
    hit(s, at, "kick", (0, 2.5) if e > 2 else (0,), 78 + e * 5)
    hit(s, at, "rim" if e < 3 else "snare", (2,), 60 + e * 7)
    hit(s, at, "shaker", [i * .5 for i in range(8)], 48)
    if e >= 4: hit(s, at, "hat", [i * .5 for i in range(8)], 50); hit(s, at, "tom3", (3.5,) if bar % 2 else (), 74)

def epic(s, at, e, bar):
    hit(s, at, "tom3", (0, .75, 1.5, 2, 2.75, 3.5), 84 + e * 5); hit(s, at, "kick", (0, 2), 104)
    hit(s, at, "tom2", (1.25, 3.25), 74 + e * 4)
    if e >= 4: hit(s, at, "snare", (1, 3), 92); hit(s, at, "clap", (1, 3), 80); hit(s, at, "tamb", [i * .5 for i in range(8)], 56)

def claps(s, at, e, bar):
    hit(s, at, "kick", (0, 2, 2.5) if e > 2 else (0, 2), 86 + e * 3); hit(s, at, "clap", (1, 3), 78 + e * 4)
    hit(s, at, "tamb", [i * .5 for i in range(8)], 54); hit(s, at, "shaker", [i * .25 for i in range(16)], 42)

def pulse(s, at, e, bar):
    hit(s, at, "kick", (0, 1, 2, 3), 76 + e * 4 + (bar % 4) * 4)
    hit(s, at, "shaker", [i * .25 for i in range(16)], 44 + (bar % 4) * 6)

BEATS = dict(highlife=highlife, afro=afro, ballad=ballad, epic=epic, claps=claps, pulse=pulse)


def rise_and_build():
    s = Song("rise-and-build", 96, 62, 11)
    s.section("1 4add 6 4add", 1, piano="broken", pad="hold", bass="low")
    s.section("2 5", 2, piano="broken", pad="hold", strings="hold", bass="low", beat="pulse", fill=1)
    a = s.section("1 5/7 6 4 1 5/7 6 5", 4, piano="stab", pad="hold", guitar="picked", bass="walk", beat="highlife", crash=1)
    tune = [(0, 9, 1), (1, 11, .5), (1.5, 12, 1), (3, 11, .5), (3.5, 9, .5), (4, 8, 1.5), (6, 6, .5), (6.5, 8, .5), (7, 9, .75), (8, 7, 1), (9, 9, .5), (9.5, 11, 1.5), (11.5, 12, .5), (12, 14, 1), (13, 12, .5), (13.5, 10, .5), (14, 9, .5), (14.5, 7, 1.4)]
    s.tune("kalimba", a, tune, 88); s.tune("kalimba", a + 4, tune[:-6] + [(12, 11, 1.5), (13.5, 9, .5), (14, 8, 1.8)], 92)
    b = s.section("6 4 1 5 6 4 1 5", 2, piano="broken", pad="hold", bass="low", guitar="picked", beat="ballad")
    s.tune("flute", b, [(0, 9, 2), (2, 7, 1), (3, 8, 1), (4, 9, 3), (8, 11, 2), (10, 9, 1), (11, 7, 1), (12, 8, 3.5)], 74)
    s.tune("flute", b + 4, [(0, 12, 2), (2, 11, 1), (3, 9, 1), (4, 10, 1.5), (5.5, 9, 1.5), (8, 11, 2), (10, 9, 1), (11, 11, 1), (12, 11, 3.5)], 80)
    s.section("4 5", 3, piano="broken", strings="hold", pad="hold", bass="low", beat="pulse", fill=1)
    c = s.section("4 5 3 6 4 5 1 1", 5, piano="stab", strings="wide", choir="hold", guitar="picked", bass="walk", beat="highlife", crash=1)
    top = [(0, 12, 1.5), (1.5, 14, .5), (2, 12, 1.5), (4, 13, 1.5), (5.5, 15, .5), (6, 13, 1.5), (8, 13, 1.5), (9.5, 11, .5), (10, 13, 1.5), (12, 14, 1.5), (13.5, 12, .5), (14, 11, 1.8), (16, 12, 1.5), (17.5, 14, .5), (18, 16, 1.5), (20, 15, 1.5), (21.5, 13, .5), (22, 11, 1.5), (24, 14, 5)]
    s.tune("trumpet", c, top, 88, -1); s.tune("kalimba", c, top, 84)
    return s

def holy_ground():
    s = Song("holy-ground", 72, 67, 12)
    s.section("1add 4maj 1add 4maj", 0, piano="slowly", pad="hold")
    a = s.section("1 5/7 6 4 1 5/7 6 4", 1, piano="broken", pad="hold", cello="low")
    s.tune("violin", a, [(0, 4, 3), (3, 2, 1), (4, 1, 4), (8, 2, 2), (10, 4, 2), (12, 5, 2.5), (14.5, 4, 1.5), (16, 4, 3), (19, 7, 1), (20, 6, 4), (24, 7, 2), (26, 4, 2), (28, 5, 3.6)], 66)
    b = s.section("6 4 1 5 6 4 1/3 5sus", 3, piano="broken", pad="hold", slow="hold", oohs="hold", bass="low", beat="ballad")
    s.tune("violin", b, [(0, 7, 2), (2, 9, 2), (4, 8, 1), (5, 7, 3), (8, 7, 2), (10, 11, 2), (12, 8, 3.6), (16, 9, 2), (18, 11, 2), (20, 10, 1), (21, 9, 3), (24, 9, 2), (26, 7, 2), (28, 8, 3.6)], 76)
    c = s.section("1 5/7 6 4 1 5 4 1", 5, piano="broken", strings="wide", choir="hold", bass="low", timpani="roll", beat="ballad", crash=1)
    s.tune("horn", c, [(0, 4, 3), (3, 7, 1), (4, 6, 4), (8, 7, 2), (10, 9, 2), (12, 7, 3.6), (16, 9, 3), (19, 11, 1), (20, 8, 4), (24, 7, 2), (26, 5, 2), (28, 4, 3.8)], 84, -1)
    return s

def living_flame():
    s = Song("living-flame", 108, 65, 13)
    s.section("6 4 1 5", 1, marimba="picked", pad="hold", beat="afro")
    a = s.section("6 4 1 5 6 4 1 5", 3, marimba="picked", rhodes="offbeat", pad="hold", sub="bounce", beat="afro", crash=1)
    call = [(0, 7, .5), (.75, 7, .5), (1.5, 9, .75), (2.5, 8, .5), (3, 7, .75), (4, 5, .75), (5, 7, 1.5), (8, 7, .5), (8.75, 9, .5), (9.5, 11, .75), (10.5, 9, .5), (11, 8, .75), (12, 8, 1.5), (14, 6, .5), (14.5, 8, 1)]
    s.tune("kalimba", a, call, 92); s.tune("kalimba", a + 4, call, 94)
    b = s.section("4 5 6 1/3 4 5 6 6", 5, piano="offbeat", brass="stab", organ="hold", choir="hold", sub="bounce", beat="afro", crash=1)
    top = [(0, 12, 1), (1.5, 12, .5), (2, 11, 1.5), (4, 11, 1), (5.5, 13, .5), (6, 11, 1.5), (8, 12, 1), (9.5, 14, .5), (10, 12, 1.5), (12, 11, 1), (13.5, 9, .5), (14, 11, 1.8), (16, 12, 1), (17.5, 12, .5), (18, 14, 1.5), (20, 13, 1), (21.5, 11, .5), (22, 13, 1.5), (24, 14, 3), (28, 12, 1.5), (30, 11, 1.5)]
    s.tune("trumpet", b, top, 86, -1); s.tune("kalimba", b, top, 88)
    d = s.section("6 4 1 5", 2, marimba="picked", pad="hold", oohs="hold", sub="bounce", beat="pulse", fill=1)
    s.tune("flute", d, [(0, 9, 1.5), (2, 7, 1.5), (4, 7, 3), (8, 11, 1.5), (10, 9, 1.5), (12, 8, 3)], 80)
    e = s.section("4 5 6 1/3 4 5 1 1", 5, piano="offbeat", brass="stab", organ="hold", choir="hold", strings="hold", sub="bounce", beat="afro", crash=1)
    s.tune("trumpet", e, top[:-3] + [(24, 14, 4), (29, 11, .5), (29.5, 12, .5), (30, 14, 1.8)], 90, -1); s.tune("kalimba", e, top[:-3], 90)
    return s

def still_waters():
    s = Song("still-waters", 60, 60, 14)
    s.section("1add 4maj 6m7 4maj", 0, harp="ripple", halo="hold", pad="hold")
    a = s.section("1 5/7 6m7 4maj 2m7 5sus 1add 1add", 1, harp="ripple", pad="hold", slow="hold")
    s.tune("flute", a, [(0, 9, 3), (3, 8, 1), (4, 8, 3.5), (8, 7, 2), (10, 9, 2), (12, 7, 3.6), (16, 8, 2), (18, 10, 2), (20, 11, 3.5), (24, 9, 6)], 66)
    b = s.section("4maj 5/7 6m7 1/3 4maj 5sus 1add 1add", 2, harp="ripple", piano="slowly", pad="hold", slow="wide", oohs="hold", cello="low")
    s.tune("cello", b, [(0, 5, 3), (3, 4, 1), (4, 4, 3.6), (8, 7, 3), (11, 8, 1), (12, 9, 3.6), (16, 9, 2), (18, 7, 2), (20, 8, 3.6), (24, 7, 6)], 76, -1)
    s.tune("box", b, [(2, 14, 1), (3, 16, 1), (10, 18, 1), (11, 16, 1), (18, 14, 1), (19, 16, 1), (26, 18, 1), (27, 21, 1)], 62)
    return s

def generations():
    s = Song("generations", 88, 65, 15)
    s.section("6 4 6 4", 1, strings="drive", pad="hold", cello="low")
    a = s.section("6 4 1 5 6 4 1 5", 3, strings="drive", slow="hold", bass="low", timpani="roll", beat="epic", crash=1)
    s.tune("horn", a, [(0, 5, 3), (3, 7, 1), (4, 5, 4), (8, 7, 2), (10, 9, 2), (12, 8, 3.6), (16, 9, 3), (19, 7, 1), (20, 7, 4), (24, 9, 2), (26, 11, 2), (28, 8, 3.6)], 84, -1)
    b = s.section("2 4 6 5", 2, piano="broken", slow="hold", oohs="hold", bass="low", beat="pulse", fill=1)
    s.tune("violin", b, [(0, 8, 2), (2, 10, 2), (4, 12, 3), (7, 11, 1), (8, 9, 2), (10, 12, 2), (12, 13, 3.6)], 82)
    c = s.section("4 5 6 1 4 5 6 5", 5, strings="drive", brass="hold", choir="wide", bass="walk", timpani="roll", beat="epic", crash=1)
    top = [(0, 9, 1.5), (1.5, 10, .5), (2, 12, 2), (4, 11, 3), (7, 13, 1), (8, 12, 3), (11, 14, 1), (12, 11, 3.6), (16, 14, 1.5), (17.5, 12, .5), (18, 10, 2), (20, 11, 3), (23, 13, 1), (24, 14, 3), (27, 12, 1), (28, 13, 3.6)]
    s.tune("horn", c, top, 92, -1); s.tune("violin", c, top, 90)
    d = s.section("4 5 1 1", 5, strings="wide", brass="hold", choir="wide", bass="low", timpani="roll", beat="epic", crash=1)
    s.tune("horn", d, [(0, 12, 2), (2, 10, 2), (4, 11, 3), (7, 13, 1), (8, 14, 7)], 94, -1); s.tune("violin", d, [(0, 12, 2), (2, 10, 2), (4, 11, 3), (7, 13, 1), (8, 14, 7)], 90)
    return s

def morning_joy():
    s = Song("morning-joy", 104, 57, 16)
    s.section("1 4add 1 4add", 1, nylon="picked", pad="hold")
    a = s.section("1 5 6 4 1 5 4 4", 3, guitar="strum", nylon="picked", bass="walk", beat="claps", crash=1)
    tune = [(0, 9, .5), (.5, 11, 1), (2, 11, .5), (2.5, 12, .5), (3, 11, .75), (4, 8, 1.5), (6, 8, .5), (6.5, 9, 1), (8, 7, .5), (8.5, 9, 1), (10, 9, .5), (10.5, 11, 1), (12, 12, 2), (14.5, 11, .5), (15, 9, .75)]
    s.tune("box", a, tune, 84, 1); s.tune("marimba", a, tune, 78); s.tune("box", a + 4, tune[:-3] + [(12, 7, 3)], 84, 1); s.tune("marimba", a + 4, tune[:-3] + [(12, 7, 3)], 80)
    b = s.section("6 4 1 5 6 4 5 5", 2, piano="broken", guitar="strum", strings="hold", bass="low", beat="claps")
    s.tune("flute", b, [(0, 7, 2), (2, 9, 2), (4, 10, 2), (6, 9, 2), (8, 9, 2), (10, 11, 2), (12, 8, 3.5), (16, 9, 2), (18, 12, 2), (20, 12, 2), (22, 10, 2), (24, 11, 5)], 78, 1)
    c = s.section("1 5 6 4 1 5 4 1", 5, guitar="strum", piano="stab", strings="hold", oohs="hold", bass="walk", beat="claps", crash=1)
    top = [(0, 14, 1.5), (1.5, 13, .5), (2, 11, 1.5), (4, 13, 1.5), (5.5, 11, .5), (6, 8, 1.5), (8, 9, 1), (9, 11, 1), (10, 12, 1), (11, 11, 1), (12, 10, 1.5), (13.5, 12, 2), (16, 14, 1.5), (17.5, 13, .5), (18, 11, 1.5), (20, 13, 1.5), (21.5, 15, .5), (22, 13, 1.5), (24, 12, 1.5), (25.5, 10, 2), (28, 14, 3.5)]
    s.tune("box", c, top, 86, 1); s.tune("marimba", c, top, 86); s.tune("flute", c, top, 74, 1)
    return s


def equal(x, low, high):
    if low: x = sosfilt(butter(2, low, "hp", fs=SR, output="sos"), x, axis=0)
    if high: x = sosfilt(butter(2, high, "lp", fs=SR, output="sos"), x, axis=0)
    return x.astype(np.float32)

def play(song, layer, folder):
    midi, track = mido.MidiFile(ticks_per_beat=TICKS), mido.MidiTrack()
    midi.tracks.append(track)
    channel = 9 if layer.startswith("dr_") else 0
    track.append(mido.MetaMessage("set_tempo", tempo=mido.bpm2tempo(song.bpm)))
    if channel == 0: track.append(mido.Message("program_change", program=SOUNDS[layer][0], channel=0))
    events = sorted(e for at, length, pitch, loud in song.t[layer] for e in ((at, 1, pitch, loud), (at + length, 0, pitch, 0)))
    now = 0
    for at, on, pitch, loud in events:
        track.append(mido.Message("note_on" if on else "note_off", note=pitch, velocity=loud, channel=channel, time=at - now)); now = at
    path = f"{folder}/{layer}"
    midi.save(path + ".mid")
    subprocess.run(["fluidsynth", "-ni", "-q", "-g", "0.6", "-r", str(SR), "-R", "0", "-C", "0", "-O", "float", "-T", "wav", "-F", path + ".wav", SF, path + ".mid"], check=True, capture_output=True)
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path + ".wav", "-f", "f32le", "-ac", "2", "-"], capture_output=True, check=True).stdout
    return layer, np.frombuffer(raw, np.float32).reshape(-1, 2)

def make(song):
    rng, bar = np.random.default_rng(3), 240 / song.bpm
    length = int(SR * (song.bars * bar + TAIL))
    with tempfile.TemporaryDirectory() as folder, ThreadPoolExecutor(4) as pool:
        layers = dict(pool.map(lambda layer: play(song, layer, folder), song.t))
    t = np.arange(int(.28 * SR)) / SR
    thump = (np.sin(2 * np.pi * (48 * t + (110 / 28) * (1 - np.exp(-28 * t)))) * np.exp(-t * 13)).astype(np.float32)
    dip = 1 - .3 * np.exp(-np.arange(int(.3 * SR)) / SR * 14)
    kick, duck = np.zeros(length, np.float32), np.ones(length, np.float32)
    for at, _, _, loud in song.t.get("dr_kick", []):
        i = int(at / TICKS * 60 / song.bpm * SR)
        kick[i:i + len(thump)] += thump * (loud / 127) ** 1.5
        duck[i:i + len(dip)] = np.minimum(duck[i:i + len(dip)], dip)
    dry, wet = np.zeros((length, 2), np.float32), np.zeros((length, 2), np.float32)
    for layer, sound in layers.items():
        drum = layer.startswith("dr_")
        _, db, echo, side, low, high = DRUMS[layer[3:]] if drum else SOUNDS[layer]
        x = np.zeros((length, 2), np.float32); n = min(length, len(sound)); x[:n] = sound[:n]
        x = equal(x, low, high)
        level = np.abs(x).max(1); active = level > level.max() * .05
        gain = 10 ** ((db + 13) / 20) / np.percentile(level[active], 97) if drum else 10 ** (db / 20) / np.sqrt((x[active] ** 2).mean())
        x = x * gain * np.array([1 - max(0, side), 1 + min(0, side)], np.float32)
        if not drum: x *= duck[:, None]
        dry += x; wet += x * echo
    dry += (kick * .3)[:, None]
    for first in song.swells:
        k = int(1.6 * SR); end = int(first * bar * SR)
        if end < k: continue
        ramp = np.linspace(0, 1, k)[:, None]; noise = rng.standard_normal((k, 2)).astype(np.float32)
        swell = (equal(noise, 500, 2500) * (1 - ramp) + equal(noise, 2500, 9000) * ramp) * ramp ** 3 * .05
        wet[end - k:end] += swell; dry[end - k:end] += swell * .6
    room = equal(rng.standard_normal((int(2.6 * SR), 2)) * np.exp(-np.arange(int(2.6 * SR)) / SR * 2.7)[:, None], 250, 6500)
    room /= np.sqrt((room ** 2).sum(0))
    mix = dry + np.stack([fftconvolve(wet[:, c], room[:, c])[:length] for c in (0, 1)], 1) * .8
    mix = np.tanh(mix * 1.5) / 1.5
    fade = np.ones(length); k = int(2.5 * SR); fade[-k:] = np.cos(np.linspace(0, np.pi / 2, k)) ** 1.5
    mix *= fade[:, None]; mix /= np.abs(mix).max() * 1.02
    os.makedirs(OUT, exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-af", "loudnorm=I=-15:TP=-1.5:LRA=11:linear=true", "-ar", str(SR), "-c:a", "libmp3lame", "-b:a", "144k", "-map_metadata", "-1", f"{OUT}/{song.name}.mp3"], input=mix.astype(np.float32).tobytes(), check=True)
    levels = [round(20 * np.log10(np.sqrt((mix[int(b * bar * SR):int((b + 4) * bar * SR)] ** 2).mean()) + 1e-9), 1) for b in range(0, song.bars, 4)]
    print(song.name, "bars", song.bars, "bpm", song.bpm, "seconds", round(song.bars * bar, 2), "level every four bars", levels, flush=True)

if __name__ == "__main__":
    for song in (rise_and_build, holy_ground, living_flame, still_waters, generations, morning_joy):
        if not sys.argv[1:] or song.__name__.replace("_", "-") in sys.argv[1:]:
            make(song())
