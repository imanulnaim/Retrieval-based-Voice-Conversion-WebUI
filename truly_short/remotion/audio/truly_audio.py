# Soundtrack for "Teropong Keropok Lekor" (Truly Terengganu tourism short): original score + SFX, ducked under the
# uploaded voice-over. Uses the skill's own synth kit (dsp.py, instruments.py, sfx_gen.py).
# usage: python3 truly_audio.py <voice.wav> <words.json> <out_dir>
import json
import os
import subprocess
import sys
import numpy as np
from scipy import ndimage
from dsp import SR, ns, tt, rng, lp, hp, bp, place, pan, st, widen, fades, dbg, integrated, true_peak, write_wav, read_wav, make_ir, convolve_st, modal, colored
from instruments import m2f, glock, vibes, pluck, pad, brush, timpani, cymbal, triangle, snare, snare_roll, brass
from sfx_gen import whoosh, clink, hammer_hit, push_thump, bird_chirps, breeze, water_bed, applause, bubbles, stroll_step

VOICE, WORDS, OUT = sys.argv[1:4]
_st = st
st = lambda x: x if np.ndim(x) == 2 else _st(x)  # noqa: E731  (some generators are already stereo)
DUR = 79.0
N = ns(DUR)
R = rng(11)

# word beats (s), from the voice timing (story.ts W)
W = dict(n244=1.02, n7=3.58, n128=5.06, semua=7.82, wan=10.06, lekor1=14.8, teropong=16.62, nampok1=19.28, nampok2=20.64,
         nampok3=21.8, lagi=22.92, jauh=24.6, tengok=26.24, kata=26.98, rupanya=28.3, n30=30.6, sampai=32.3, n85=34.26,
         tour=35.84, c1=39.58, c2=40.7, c3=42.24, c4=43.42, c5=44.68, c6=46.16, mekara=48.7, awang=49.42, kenanga=50.76,
         n2025=53.88, n15=55.74, datang=57.12, rm=59.66, depan=62.34, n17=63.4, april=65.14, candat=66.92, sotong=67.24,
         turun=68.84, laut=70.88, biru=71.22, akumai=72.2, tag=74.74, lekor4=76.44)
SHOT_STARTS = [3.4, 5.0, 9.7, 15.9, 19.0, 23.7, 33.5, 37.6, 47.7, 52.9, 61.8, 65.0, 68.3, 72.0]

# ------------------------------------------------------------------ score
BEAT = 0.5                         # 120 bpm, sunny
mus = np.zeros((2, N))
bed = np.zeros((2, N))


def chord(root, kind="maj"):
    iv = {"maj": [0, 4, 7], "min": [0, 3, 7], "sus": [0, 5, 7]}[kind]
    return [m2f(root + i) for i in iv]


def pad_at(t0, t1, notes, vel=0.35, warm=900.0, att=0.6):
    place(bed, pad(notes, t1 - t0, vel, R, att=att, rel=0.9, warm=warm), t0)


def groove(t0, t1, prog, bright=1.0, mel=None, melody_inst="glock", busy=True):
    """pantai groove: plucked bass on 1 and 3, brush on the off-beats, rebana-like dum on 1, chord plucks on 2 and 4"""
    bar = 4 * BEAT
    nb = int(np.ceil((t1 - t0) / bar))
    for b in range(nb):
        root, kind = prog[b % len(prog)]
        tb = t0 + b * bar
        for k in range(4):
            tk = tb + k * BEAT
            if tk >= t1 - 0.05:
                break
            if k in (0, 2):
                place(mus, pan(pluck(m2f(root - 24 + (7 if k == 2 else 0)), 0.9, R, dur=0.6, bright=0.25), -0.1), tk, 0.8)
            if k == 0:
                place(mus, timpani(m2f(root - 24), 0.35, R, dur=0.5), tk, 0.5)
            if busy:
                place(mus, pan(brush(0.55, R), 0.35), tk + BEAT / 2, 0.9)
                if k in (1, 3):
                    for i, f in enumerate(chord(root, kind)):
                        place(mus, pan(pluck(f, 0.45 * bright, R, dur=0.4, bright=0.6), 0.4 - 0.2 * i), tk + 0.01 * i, 0.55)
        pad_at(tb, min(t1, tb + bar), chord(root - 12, kind), 0.16)
    if mel:
        for (beat, m, v) in mel:
            tk = t0 + beat * BEAT
            if tk < t1:
                x = glock(m2f(m), v, R) if melody_inst == "glock" else vibes(m2f(m), v, R)
                place(mus, pan(x, 0.25), tk, 0.5)


C, F, G, Am, Dm, E = 60, 65, 67, 69, 62, 64
TUNE = [(0, 72, .6), (1, 74, .5), (2, 76, .6), (3, 79, .55), (4, 76, .5), (6, 74, .5), (7, 72, .5), (8, 74, .6), (10, 79, .55),
        (11, 76, .5), (12, 74, .55), (14, 72, .6), (16, 72, .6), (17, 74, .5), (18, 76, .6), (19, 79, .55), (20, 81, .6),
        (22, 79, .5), (23, 76, .5), (24, 74, .55), (26, 76, .5), (28, 72, .6)]
# A hook (0 - 9.7): cymbal swell into a bright groove, fanfare notes on the numbers
place(mus, cymbal(0.5, R, dur=2.0), 0.0, 0.5)
groove(0.4, 9.7, [(C, "maj"), (F, "maj"), (G, "maj"), (C, "maj")], mel=TUNE)
for w, m in (("n244", 79), ("n7", 81), ("n128", 84)):
    for i, f in enumerate(chord(m - 12)):
        place(mus, pan(brass(f, 0.4, 0.55, R, kind="soft"), 0.1), W[w], 0.3)
place(mus, cymbal(0.45, R), W["semua"], 0.4)
# B Wan (9.7 - 15.9): same groove, lighter
groove(9.7, 15.9, [(F, "maj"), (C, "maj"), (G, "maj"), (C, "maj")], bright=0.8, mel=TUNE[:12], melody_inst="vibes")
# C telescope (15.9 - 23.7): sneaky pizzicato walk
for i in range(int((23.7 - 15.9) / (BEAT / 2))):
    t = 15.9 + i * BEAT / 2
    m = [57, 60, 64, 60, 57, 59, 60, 62][i % 8]
    place(mus, pan(pluck(m2f(m), 0.6, R, dur=0.22, bright=0.4), -0.15), t, 0.6)
    if i % 4 == 2:
        place(mus, pan(brush(0.45, R), 0.3), t, 0.7)
pad_at(15.9, 23.8, chord(57, "min"), 0.2, warm=600)
# D jauh (23.7 - 28.1): deflated, three falling horn notes
pad_at(23.7, 28.2, chord(50, "min"), 0.3, warm=600)
for k, t in enumerate((W["jauh"], W["tengok"], W["kata"] + 0.3)):
    place(mus, pan(brass(m2f(55 - 2 * k), 0.6, 0.55, R, kind="soft", fall=-3.0), 0.1), t, 0.45)
# E rupanya + convoy (28.1 - 37.6): timpani hit, roll, big groove
place(mus, timpani(m2f(36), 1.0, R), W["rupanya"], 0.9)
place(mus, cymbal(0.7, R, dur=3.0), W["rupanya"], 0.6)
for t, v in snare_roll(29.2, 30.55, 0.1, 0.7, R):
    place(mus, pan(snare(v, R, dur=0.15, buzz=True), 0.1), t, 0.45)
groove(30.6, 37.6, [(C, "maj"), (G, "maj"), (Am, "min"), (F, "maj")], mel=TUNE, melody_inst="vibes")
for t in (W["n30"], W["n85"]):
    for f in chord(72):
        place(mus, pan(brass(f, 0.4, 0.6, R, kind="soft"), 0.1), t, 0.3)
# F clusters (37.6 - 47.7): groove, a rising glock note per icon
groove(37.6, 47.7, [(F, "maj"), (G, "maj"), (E, "min"), (Am, "min")], bright=0.8)
for k, w in enumerate(("c1", "c2", "c3", "c4", "c5", "c6")):
    place(mus, pan(glock(m2f(72 + [0, 2, 4, 7, 9, 12][k]), 0.65, R), -0.3 + 0.12 * k), W[w], 0.6)
# G mascots (47.7 - 52.9): bouncy, chime on kenanga
groove(47.7, 52.9, [(C, "maj"), (F, "maj")], mel=[(0, 79, .5), (1, 76, .5), (2, 79, .5), (4, 84, .55), (6, 81, .5)], melody_inst="glock")
for i, m in enumerate([72, 76, 79, 84, 88]):
    place(mus, glock(m2f(m), 0.55, R, dur=2.0), W["kenanga"] + 0.07 * i, 0.5)
# H stats (52.9 - 61.8): triumphant, horn stabs on the numbers
groove(52.9, 61.8, [(C, "maj"), (F, "maj"), (Am, "min"), (G, "maj")], mel=TUNE, melody_inst="vibes")
for t in (W["n15"], W["rm"]):
    for f in chord(72):
        place(mus, pan(brass(f, 0.45, 0.6, R, kind="soft"), 0.1), t, 0.32)
    place(mus, cymbal(0.45, R), t, 0.4)
# I 2027 + candat (61.8 - 68.3)
groove(61.8, 68.3, [(F, "maj"), (G, "maj"), (C, "maj")], bright=0.9, mel=[(0, 76, .5), (2, 79, .5), (4, 81, .55), (8, 79, .5), (10, 76, .5)])
# J turun (68.3 - 72.0): drop out to a held pad, shimmer on the reveal
pad_at(68.3, 72.1, chord(65, "maj"), 0.32, warm=1100)
place(mus, cymbal(0.35, R, dur=3.0, bright=0.6), W["laut"] - 0.4, 0.4)
for i, m in enumerate([72, 76, 79, 83, 84]):
    place(mus, glock(m2f(m), 0.5, R, dur=2.2), W["biru"] + 0.09 * i, 0.5)
# K finale (72.0 - 79): full groove, resolve
place(mus, timpani(m2f(36), 0.9, R), W["akumai"], 0.8)
place(mus, cymbal(0.6, R, dur=3.0), W["akumai"], 0.55)
groove(72.0, 77.6, [(C, "maj"), (F, "maj"), (G, "maj"), (C, "maj")], mel=TUNE, melody_inst="glock")
pad_at(77.6, 79.0, chord(60, "maj"), 0.3, warm=1000)
for i, m in enumerate([72, 76, 79, 84]):
    place(mus, glock(m2f(m), 0.55, R, dur=2.0), 77.6 + 0.12 * i, 0.5)

ir = make_ir(1.1, 3)
mus = 0.82 * mus + 0.18 * convolve_st(mus, ir)[:, :N]
bed = 0.8 * bed + 0.2 * convolve_st(bed, ir)[:, :N]

# ------------------------------------------------------------------ SFX
sfx = np.zeros((2, N))


def popfx(r, f=900):
    t = tt(0.12)
    return fades(np.sin(2 * np.pi * (f * (1 + 1.5 * np.exp(-t / 0.01))) * t) * np.exp(-t / 0.03), 0.0, 0.02)


def ding(r):
    return modal(1.6, [(1568, 1.0, 0.9), (1568 * 2.76, 0.3, 0.2), (2093, 0.6, 0.7)], r)


def engine(dur, r, f0=55.0, f1=80.0):
    """big-bike rumble: pulsed low saw-ish tone + lowpassed noise, rising"""
    t = tt(dur)
    f = f0 + (f1 - f0) * np.clip(t / dur, 0, 1)
    ph = 2 * np.pi * np.cumsum(f) / SR
    tone = sum(np.sin(k * ph) / k for k in range(1, 7))
    pulse = 0.6 + 0.4 * np.sin(2 * np.pi * 11 * t) ** 2
    nz = lp(r.standard_normal(len(t)), 400)
    return fades((0.6 * tone * pulse + 0.8 * nz) * 0.5, 0.4, 0.8)


for t in SHOT_STARTS:
    place(sfx, widen(whoosh(0.5, R, peak=0.3), R) * 0.3, t - 0.3)
# sea + birds for the beach shots
place(sfx, st(water_bed(9.7, R, 0.7)) * 0.35, 0.0)
place(sfx, widen(bird_chirps(9.7, R, 0.5), R) * 0.2, 0.0)
place(sfx, st(bubbles(3.0, R, 6.0)) * 0.25, 5.4)
for w in ("n244", "n7", "n128", "semua", "lekor1"):
    place(sfx, pan(popfx(R, 1200), 0.1), W[w], 0.45)
# telescope: boing pops on each "nampok", a cluster on "lagi"
for w in ("nampok1", "nampok2", "nampok3"):
    place(sfx, pan(popfx(R, 700), 0.15), W[w], 0.55)
for k in range(9):
    place(sfx, pan(popfx(R, 900 + 90 * k), -0.4 + 0.1 * k), W["lagi"] + 0.05 * k, 0.35)
# convoy: engines roll in, horn toot
place(sfx, widen(engine(4.8, R), R) * 0.5, 28.6)
place(sfx, st(brass(m2f(64), 0.35, 0.6, R, kind="soft")) * 0.4, W["sampai"])
place(sfx, st(applause(2.5, R, 30)) * 0.4, W["n85"])
for w in ("c1", "c2", "c3", "c4", "c5", "c6"):
    place(sfx, pan(popfx(R, 1100), 0.1), W[w], 0.4)
for k in range(6):
    place(sfx, pan(stroll_step(R, 0.3), -0.2 if k % 2 else 0.2), 47.9 + 0.32 * k, 0.3)
place(sfx, ding(R), W["kenanga"], 0.35)
for k in range(12):
    place(sfx, pan(clink(R, 3000 + 300 * (k % 4)), -0.3 + 0.05 * k), W["rm"] + 0.12 * k, 0.35)
place(sfx, st(applause(2.0, R, 24)) * 0.3, W["n15"] + 0.2)
place(sfx, ding(R), W["n17"], 0.35)
place(sfx, st(water_bed(3.3, R, 0.8)) * 0.35, 65.0)
for k in range(3):
    place(sfx, pan(popfx(R, 500), 0.2), W["candat"] - 0.2 + 0.35 * k, 0.45)
place(sfx, widen(whoosh(0.8, R, peak=0.4), R) * 0.5, W["laut"] - 0.5)
place(sfx, st(water_bed(10.7, R, 0.6)) * 0.3, 68.3)
place(sfx, st(applause(3.0, R, 30)) * 0.45, W["akumai"] + 0.1)
place(sfx, popfx(R, 1000), W["tag"] + 0.3, 0.4)

# ------------------------------------------------------------------ mix
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", VOICE, "-ar", str(SR), "-ac", "1", os.path.join(OUT, "_v48.wav")], check=True)
v, _ = read_wav(os.path.join(OUT, "_v48.wav"))
voice = np.zeros((2, N))
place(voice, v[0], 0.0)
LV = integrated(voice)
# speech key from word timings: duck the score while words are spoken (attack 60 ms, release 350 ms)
key = np.zeros(N)
for w in json.load(open(WORDS)):
    key[ns(w["s"]):ns(w["e"] + 0.15)] = 1.0
key = ndimage.uniform_filter1d(key, ns(0.3))
duck_m, duck_b = dbg(-6.0 * key), dbg(-3.0 * key)
mus_n = mus * dbg(LV - 8.0 - integrated(mus))
bed_n = bed * dbg(LV - 12.0 - integrated(bed))
sfx_n = sfx * dbg(LV - 9.0 - integrated(sfx))
music = mus_n * duck_m + bed_n * duck_b
fade = np.ones(N)
fade[-ns(1.0):] = np.linspace(1, 0, ns(1.0)) ** 2
mix = (voice + music + sfx_n) * fade
mix *= dbg(-14.0 - integrated(mix))
pk = 10 ** (true_peak(mix) / 20)
lim = 10 ** (-1.2 / 20)
if pk > lim:   # gentle per-sample soft limit above the ceiling
    env = ndimage.maximum_filter1d(np.abs(mix).max(0), ns(0.01))
    g = np.minimum(1.0, lim / np.maximum(env, 1e-9))
    g = ndimage.uniform_filter1d(ndimage.minimum_filter1d(g, ns(0.01)), ns(0.005))
    mix *= g
write_wav(os.path.join(OUT, "mix.wav"), mix)
write_wav(os.path.join(OUT, "stem_music.wav"), music)
write_wav(os.path.join(OUT, "stem_sfx.wav"), sfx_n)
print("voice LUFS %.1f  mix LUFS %.1f  TP %.1f dBTP" % (LV, integrated(mix), true_peak(mix)))
