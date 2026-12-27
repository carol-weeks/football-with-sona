# SPDX-License-Identifier: AGPL-3.0-or-later
# Football with Sona: cuts and mixes the sounds in www/sfx, as 24-bit, 48,000 Hz, stereo FLAC.
#   python3 art/build_sounds.py <folder with crowd.wav and whistle48.wav> <Open World sounds folder> www/sfx
# See www/sfx/SOURCES.md for where the recordings come from. It needs numpy, scipy and soundfile.
# Copyright (C) 2026 Carol and Josh (jhdrummer3).
import os, sys
import numpy as np, soundfile as sf
from scipy.signal import butter, resample_poly, sosfilt
raw, ow, out = sys.argv[1:4]; R = 48000; os.makedirs(out, exist_ok=True); rng = np.random.default_rng(7)
def load(p):
    x, r = sf.read(p, always_2d=True); assert r == R, p
    return x if x.shape[1] == 2 else np.repeat(x, 2, 1)
def o(n): return load(f"{ow}/{n}.wav")
def cut(x, a, b, fi=.02, fo=.3):
    y = x[int(a * R):int(b * R)].copy(); n, m = int(fi * R), int(fo * R)
    y[:n] *= np.linspace(0, 1, n)[:, None]; y[-m:] *= (np.linspace(1, 0, m) ** 1.5)[:, None]; return y
def pitch(x, f): return resample_poly(x, 100, int(round(100 * f)), axis=0)     # over 1 is higher and shorter
def filt(x, kind, f): return sosfilt(butter(2, f, kind, fs=R, output="sos"), x, axis=0)
def mix(*parts):
    n = max(int(t * R) + len(x) for x, t, g in parts); y = np.zeros((n, 2))
    for x, t, g in parts: i = int(t * R); y[i:i + len(x)] += x * g
    return y
def pan(x, p):
    m = x.mean(1); l, r = m * min(1, 1 - p), m * min(1, 1 + p); n = 26
    if p < 0: r = np.r_[np.zeros(n), r[:-n]] * .8
    if p > 0: l = np.r_[np.zeros(n), l[:-n]] * .8
    return np.stack([l, r], 1)
def tone(f, d, dec=6, harm=(1,), att=.004):
    t = np.arange(int(d * R)) / R; y = sum(g * np.sin(2 * np.pi * f * (k + 1) * t) for k, g in enumerate(harm)) * np.exp(-dec * t) * np.minimum(1, t / att) * np.minimum(1, (d - t) / .01)
    return np.repeat(y[:, None], 2, 1)
def save(name, x, peak=.8):
    x = x / np.abs(x).max() * peak; x = np.round(x * 32767) / 32768
    sf.write(f"{out}/{name}.flac", x, R, format="FLAC", subtype="PCM_24")
crowd, whistle = load(raw + "/crowd.wav"), load(raw + "/whistle48.wav")
# The crowd that never stops: 24 calm seconds, with the end melted into the start so it can go around.
a = crowd[14 * R:40 * R].copy(); n = 2 * R; w = np.linspace(0, 1, n)[:, None]; loop = a[:-n].copy(); loop[:n] = a[:n] * np.sqrt(w) + a[-n:] * np.sqrt(1 - w); save("crowd", loop, .55)
save("cheer", mix((cut(crowd, 58, 64, .25, 2.5), 0, 1), (cut(o("arena_cheer"), 0, 5, .3, 1.5), .2, .35)), .8)
save("groan", mix((pitch(cut(crowd, 92.5, 97, .1, 2), .72), 0, 1), (pitch(cut(crowd, 201, 205, .1, 2), .62), .1, .8)), .6)
save("whistle", cut(whistle, .05, 1.0, .005, .4), .55)
thud, slap, grass = o("heavy_hit"), o("punch_3"), [o("grass_step"), o("grass_step_2")]
save("hit", mix((pitch(thud, .9), 0, .8), (pitch(slap, .8), .03, .5), (pitch(slap, .95), .09, .35)), .7)
save("tackle", mix((pitch(thud, .75), 0, 1), (pitch(slap, .7), .04, .6), (pitch(grass[0], .6), .22, .8)), .85)
save("step", mix((grass[0], 0, 1), (filt(thud, "low", 160), 0, .25)), .35)
# Heavy feet coming closer: louder and faster.
t, parts, i = 0, [], 0
while t < .62: parts.append((pitch(grass[i % 2], .8), t, .4 + t)); parts.append((filt(pitch(thud, .8), "low", 220), t, .3 + t * .8)); t += .135 - .02 * i / 5; i += 1
feet = mix(*parts)
for s, p in (("l", -.92), ("m", 0), ("r", .92)):
    save("rush_" + s, pan(feet, p), .85)
    save("ball_" + s, pan(pitch(o("whoosh"), .8), p), .75)
save("dodge", mix((o("whoosh_2"), 0, 1), (pitch(grass[1], .9), .08, .5)), .6)
save("throw", pitch(o("whoosh"), 1.15), .6)
save("catch", mix((pitch(slap, 1.35), 0, 1), (tone(880, .18, 18), .03, .12)), .7)
save("kick", mix((pitch(thud, 1.25), 0, 1), (pitch(slap, 1.1), 0, .5), (pitch(o("whoosh"), .9), .06, .4)), .85)
beat = tone(58, .16, 16, (1, .5, .25)); save("pressure", mix((beat, 0, 1), (beat, .17, .8), (beat, .5, 1), (beat, .67, .8), (tone(1050, .1, 10), 0, .12), (tone(1050, .1, 10), .5, .12)), .8)
save("coin", mix(*[(tone(3100 + 60 * (k % 2), .09, 22, (1, .6, .3)), k * .07, .8 - k * .04) for k in range(9)], (tone(2700, .5, 9, (1, .7, .5)), .75, .8)), .4)
for k in range(9):   # the kicking tone goes from ear to ear, and is highest in the middle
    save(f"aim{k}", pan(tone(330 * 2 ** ((4 - abs(k - 4)) / 4 * 1.25), .13, 5, (1, .3)), (k - 4) / 4 * .95), .5)
save("click", tone(1300, .04, 60), .25); save("wrong", mix((tone(262, .3, 7, (1, .4)), 0, 1), (tone(220, .4, 7, (1, .4)), .17, 1)), .4)
bell = (1, .4, .2); save("badge", mix(*[(tone(f, .6, 6, bell), k * .09, 1) for k, f in enumerate((784, 988, 1175, 1568))]), .45); save("hello", mix(*[(tone(f, .8, 5, bell), k * .16, 1) for k, f in enumerate((523, 659, 784))]), .4)
# A short marching band tune, written for this game: brass and drums.
def brass(f, d):
    t = np.arange(int(d * R)) / R; v = 1 + .004 * np.sin(2 * np.pi * 5.5 * t) * np.minimum(1, t / .2); ph = 2 * np.pi * f * np.cumsum(v) / R; env = np.minimum(1, t / .025) * np.minimum(1, (d - t) / .04) * (.75 + .25 * np.exp(-8 * t))
    y = sum(np.sin(k * ph) / k ** (1.05 + .5 * np.exp(-t * 25)) for k in range(1, 13)) * env; return filt(np.repeat(y[:, None], 2, 1), "low", 4200)
def snare(g): n = int(.11 * R); return np.repeat((rng.standard_normal(n) * np.exp(-np.arange(n) / R * 45) * g)[:, None], 2, 1)
q, P, t = .21, [], 0
for m, l in ((67, 1), (72, 1), (76, 1), (79, 2), (76, 1), (79, 2), (81, 1), (79, 1), (77, 1), (74, 1), (76, 1), (72, 3)):
    for dm, g, p in ((0, .5, -.3), (-5 if m in (72, 77) else -3 if m % 12 in (7, 4) else -4, .3, .4), (-24, .45, 0)): P.append((pan(brass(440 * 2 ** ((m + dm - 69) / 12), l * q * .93), p), t, g))
    t += l * q
for k in range(16): P.append((snare(.6 if k % 2 else .35), k * q, .8)); P.append((tone(62, .2, 14, (1, .3)), k * q, 1.6 if k % 2 == 0 else 0))
b = mix(*P); e = b.copy()
for d, g in ((.07, .3), (.15, .2), (.24, .12)): n = int(d * R); e[n:] += g * b[:-n]
save("band", e, .5)
print(len(os.listdir(out)), "files")
