# Soundtrack for "Kasut Mulut Ikan" (Terengganu child-maintenance short): original score + SFX, ducked under the
# uploaded voice-over. Uses the skill's own synth kit (dsp.py, instruments.py, sfx_gen.py).
# usage: python3 nafkah_audio.py <voice.wav> <words.json> <out_dir>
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
DUR = 95.0
N = ns(DUR)
R = rng(7)

# word beats (s), from the voice timing (story.ts W)
W = dict(ghaib=15.94, beras=20.22, ternganga=23.38, mahal=28.5, susah=29.66, malu=31.0, rupanya=33.04, lantik=36.24,
         tanggung=38.06, nafkah1=40.44, nafkah2=41.48, fasakh=42.8, taklik=43.64, mudah=49.1, liat=52.86, penjara=56.86,
         n14=57.38, n30=58.32, lunas=63.1, n1531=68.94, n1719=71.78, sembilan=75.08, n30k=79.74, n1700=82.16,
         ternganga2=87.2, takut=89.26, mahkamah=90.86, hak=92.4)
SHOT_STARTS = [4.5, 7.4, 11.0, 14.2, 17.8, 22.2, 25.6, 32.6, 39.9, 44.6, 49.9, 53.8, 59.8, 64.9, 74.6, 77.1, 84.8, 89.0]

# ------------------------------------------------------------------ score
BEAT = 0.6                         # 100 bpm
mus = np.zeros((2, N))
bed = np.zeros((2, N))             # pads / drones (ducked less)


def chord(root, kind="maj"):
    iv = {"maj": [0, 4, 7], "min": [0, 3, 7], "sus": [0, 5, 7]}[kind]
    return [m2f(root + i) for i in iv]


def pad_at(t0, t1, notes, vel=0.35, warm=900.0, att=0.6):
    place(bed, pad(notes, t1 - t0, vel, R, att=att, rel=0.9, warm=warm), t0)


def groove(t0, t1, prog, bright=1.0, mel=None, melody_inst="glock", busy=True):
    """kampung groove: plucked bass on 1 and 3, brush 'tak' on the off-beats, low 'dum' (rebana-like) on 1,
    chord plucks on 2 and 4; prog = list of (root midi, kind) one per bar (4 beats)"""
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
                place(mus, pan(pluck(m2f(root - 24 + (7 if k == 2 else 0)), 0.9, R, dur=0.7, bright=0.25), -0.1), tk, 0.8)
            if k == 0:
                place(mus, timpani(m2f(root - 24), 0.35, R, dur=0.6), tk, 0.5)
            if busy:
                place(mus, pan(brush(0.55, R), 0.35), tk + BEAT / 2, 0.9)
                if k in (1, 3):
                    for i, f in enumerate(chord(root, kind)):
                        place(mus, pan(pluck(f, 0.45 * bright, R, dur=0.45, bright=0.6), 0.4 - 0.2 * i), tk + 0.01 * i, 0.55)
        pad_at(tb, min(t1, tb + bar), chord(root - 12, kind), 0.18)
    if mel:
        for (beat, m, v) in mel:
            tk = t0 + beat * BEAT
            if tk < t1:
                x = glock(m2f(m), v, R) if melody_inst == "glock" else vibes(m2f(m), v, R)
                place(mus, pan(x, 0.25), tk, 0.5)


D, G, A, Bm, Em, Fs = 62, 67, 69, 71, 64, 66
# A hook (0 - 7.4): tense drone, timpani, roll into the flash
pad_at(0.0, 7.6, chord(50, "min"), 0.32, warm=600, att=0.15)
for t, v in [(0.0, 0.9), (2.4, 0.55), (4.5, 0.8), (6.0, 0.5)]:
    place(mus, timpani(m2f(38), v, R), t, 0.9)
for t, v in snare_roll(5.6, 7.35, 0.1, 0.7, R):
    place(mus, pan(snare(v, R, dur=0.15, buzz=True), 0.1), t, 0.5)
place(mus, cymbal(0.8, R), 7.4, 0.7)
# B kampung (7.4 - 25.6): warm groove, pentatonic glock tune
MEL1 = [(0, 74, .6), (1, 76, .5), (2, 78, .6), (3, 81, .5), (4, 78, .55), (6, 76, .5), (7, 74, .5), (8, 76, .6), (10, 81, .5),
        (11, 78, .5), (12, 76, .6), (14, 74, .55), (16, 74, .6), (17, 76, .5), (18, 78, .6), (19, 81, .5), (20, 83, .55),
        (22, 81, .5), (23, 78, .5), (24, 76, .6), (26, 78, .5), (28, 74, .6)]
groove(7.4, 18.0, [(D, "maj"), (G, "maj"), (A, "maj"), (D, "maj")], mel=MEL1)
# veranda / shoe: same groove thinner, minor tint
groove(18.0, 25.6, [(Bm, "min"), (G, "maj"), (Em, "min"), (A, "maj")], bright=0.7, mel=[(0, 78, .45), (2, 76, .4), (4, 74, .45), (8, 71, .4), (10, 74, .4)])
# C worry (25.6 - 33.0): pad + soft plucks, three falling notes on mahal / susah / malu
pad_at(25.6, 33.1, chord(59, "min"), 0.3, warm=700)
for k, w in enumerate(["mahal", "susah", "malu"]):
    place(mus, pan(pluck(m2f(66 - 3 * k), 0.7, R, dur=1.2, bright=0.3), 0.2), W[w], 0.7)
# D rupanya (33.0 - 53.8): bright, cymbal swell + vibes tune
place(mus, cymbal(0.6, R, dur=3.0), W["rupanya"] - 0.02, 0.6)
place(mus, timpani(m2f(38), 0.9, R), W["rupanya"], 0.8)
MEL2 = [(0, 78, .6), (1, 81, .55), (2, 83, .6), (4, 81, .55), (5, 78, .5), (6, 76, .55), (8, 78, .6), (10, 74, .5), (12, 76, .55),
        (13, 78, .5), (14, 81, .6), (16, 83, .6), (18, 86, .55), (20, 83, .5), (22, 81, .5), (24, 78, .6)]
groove(33.0, 44.6, [(D, "maj"), (A, "maj"), (Bm, "min"), (G, "maj")], mel=MEL2, melody_inst="vibes")
groove(44.6, 49.9, [(G, "maj"), (D, "maj")], mel=[(0, 74, .5), (2, 78, .5), (4, 81, .55), (6, 86, .6)])
# boat: a sly minor pizzicato walk
groove(49.9, 53.8, [(Bm, "min"), (Fs, "min")], bright=0.6, busy=True)
# E jail (53.8 - 64.9): comedic staccato walk, triangle; release = glock run up on "lunas"
for i in range(int((64.9 - 53.8) / (BEAT / 2))):
    t = 53.8 + i * BEAT / 2
    if t > W["lunas"] - 0.3 and t < W["lunas"] + 0.6:
        continue
    m = [47, 50, 54, 50, 47, 49, 50, 52][i % 8] - (0 if t < W["lunas"] else -3)
    place(mus, pan(pluck(m2f(m), 0.6, R, dur=0.25, bright=0.4), -0.15), t, 0.6)
    if i % 4 == 2:
        place(mus, pan(brush(0.45, R), 0.3), t, 0.7)
pad_at(53.8, 63.2, chord(47, "min"), 0.2, warm=600)
for i, m in enumerate([74, 76, 78, 81, 83, 86]):
    place(mus, pan(glock(m2f(m), 0.6, R), -0.3 + 0.12 * i), W["lunas"] + 0.06 * i, 0.55)
pad_at(63.2, 65.0, chord(62, "maj"), 0.25)
# F stack (64.9 - 77.1): triumphant groove + soft horn stabs
MEL3 = [(0, 74, .6), (2, 78, .6), (4, 81, .65), (6, 86, .6), (8, 83, .6), (10, 81, .55), (12, 78, .6), (14, 81, .6), (16, 83, .65),
        (18, 86, .65), (20, 88, .6), (22, 86, .6), (24, 83, .6), (26, 81, .6), (28, 78, .6), (30, 74, .65)]
groove(64.9, 77.1, [(D, "maj"), (G, "maj"), (Bm, "min"), (A, "maj")], mel=MEL3)
for t in [W["n1531"] + 0.3, W["n1719"] + 0.2, W["sembilan"]]:
    for f in chord(62):
        place(mus, pan(brass(f, 0.35, 0.6, R, kind="soft"), 0.1), t, 0.25)
place(mus, cymbal(0.5, R), W["sembilan"], 0.45)
# G towers (77.1 - 84.8): drone, boom on "30 ribu", fragile pluck on "1,700"
pad_at(77.1, 85.0, chord(50, "min"), 0.32, warm=500)
place(mus, timpani(m2f(33), 1.0, R, dur=3.0), W["n30k"], 1.0)
place(mus, cymbal(0.5, R, dur=3.0, bright=0.6), W["n30k"], 0.4)
for k in range(3):
    place(mus, pan(pluck(m2f(74 - 2 * k), 0.5, R, dur=1.0, bright=0.3), 0.3), W["n1700"] + 0.35 * k, 0.55)
# H finale (84.8 - 95): warm golden, slow tune, resolve on "hak"
pad_at(84.8, 89.0, chord(59, "min"), 0.28, warm=800)
pad_at(89.0, 95.0, chord(62, "maj"), 0.32, warm=1000)
groove(89.0, 94.6, [(G, "maj"), (A, "maj"), (D, "maj")], bright=0.8, mel=[(0, 78, .5), (2, 81, .5), (4, 83, .55), (6, 86, .6)])
place(mus, cymbal(0.45, R, dur=3.5), W["hak"], 0.5)
for i, m in enumerate([74, 78, 81, 86]):
    place(mus, glock(m2f(m), 0.55, R, dur=2.5), W["hak"] + 0.5 + 0.12 * i, 0.5)

# room reverb on the score
ir = make_ir(1.1, 3)
mus = 0.82 * mus + 0.18 * convolve_st(mus, ir)[:, :N]
bed = 0.8 * bed + 0.2 * convolve_st(bed, ir)[:, :N]

# ------------------------------------------------------------------ SFX
sfx = np.zeros((2, N))


def pop(r, f=900):
    t = tt(0.12)
    return fades(np.sin(2 * np.pi * (f * (1 + 1.5 * np.exp(-t / 0.01))) * t) * np.exp(-t / 0.03), 0.0, 0.02)


def flap(r):
    t = tt(0.15)
    return fades((bp(r.standard_normal(len(t)), 500, 3500, 1) * np.exp(-t / 0.012) + 0.6 * np.sin(2 * np.pi * 140 * t) * np.exp(-t / 0.02)), 0.0, 0.02)


def ding(r):
    return modal(1.6, [(1568, 1.0, 0.9), (1568 * 2.76, 0.3, 0.2), (2093, 0.6, 0.7)], r)


for t in SHOT_STARTS:
    place(sfx, widen(whoosh(0.55, R, peak=0.3), R) * 0.35, t - 0.3)
# hook: footsteps + sweat drop
for k in range(8):
    place(sfx, pan(stroll_step(R, 0.3), -0.15 if k % 2 else 0.15), 0.25 + 0.55 * k, 0.35)
place(sfx, pop(R, 1500), 2.4, 0.25)
# kampung ambience: birds + breeze; sea under the boat shot
place(sfx, widen(bird_chirps(18.2, R, 0.6), R) * 0.25, 7.4)
place(sfx, st(breeze(18.2, R, 0.6)) * 0.2, 7.4)
place(sfx, st(water_bed(4.2, R, 0.6)) * 0.3, 49.7)
# ex vanishes: puff
place(sfx, widen(whoosh(0.4, R, peak=0.05, f_lo=1200, f_hi=4000, tail=0.15), R) * 0.6, W["ghaib"])
place(sfx, pop(R, 600), W["ghaib"] + 0.02, 0.5)
# coins on "beras"
for k in range(4):
    place(sfx, pan(clink(R, 3200 + 400 * k), 0.2), W["beras"] - 1.5 + 0.12 * k, 0.4)
# shoe flaps (mouth of a fish)
for t0 in (W["ternganga"], W["ternganga2"]):
    for k in range(4):
        place(sfx, pan(flap(R), 0.1), t0 + 0.35 * k, 0.6)
# MAIDAM appoints / pays: stamp thumps
for t in (W["lantik"], W["tanggung"]):
    place(sfx, hammer_hit(R, 0.7), t, 0.4)
# folders pop in
for w in ("nafkah1", "nafkah2", "fasakh", "taklik"):
    place(sfx, pan(pop(R, 1100), 0.1), W[w], 0.4)
place(sfx, ding(R), W["mudah"], 0.3)
place(sfx, pop(R, 1800), W["liat"], 0.3)
# jail: bars clang, tally scratches, door on "lunas"
place(sfx, hammer_hit(R, 1.0), 53.85, 0.5)
for w in ("n14", "n30"):
    for k in range(5):
        place(sfx, pan(bp(R.standard_normal(ns(0.08)), 1500, 6000, 1) * np.exp(-tt(0.08) / 0.03), 0.3), W[w] + 0.08 * k, 0.35)
for k in range(5):
    place(sfx, pan(clink(R, 900 + 200 * k), -0.2), W["lunas"] + 0.05 * k, 0.45)
place(sfx, push_thump(R), W["lunas"] + 0.45, 0.6)
# successes
place(sfx, ding(R), W["n1531"] + 0.3, 0.45)
place(sfx, st(applause(2.2, R, 18)) * 0.35, W["sembilan"] + 0.2)
place(sfx, pop(R, 700), W["n1700"], 0.5)
place(sfx, ding(R), W["hak"] + 0.4, 0.35)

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
fade[-ns(1.2):] = np.linspace(1, 0, ns(1.2)) ** 2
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
