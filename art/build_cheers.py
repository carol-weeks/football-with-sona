# SPDX-License-Identifier: AGPL-3.0-or-later
# Football with Sona: makes the cheerleaders' chants (the h_ lines of www/lines.js), as 24-bit, 48,000 Hz, stereo FLAC.
#   KOKORO=folder python3 art/build_cheers.py lines.json www/voices [part parts]
# Six voices shout each short piece together. Every piece starts on a beat, and (clap, clap) is two claps in time.
# See build_voices.py for what it needs. Finished lines are skipped; REDO="h_td_1" makes one again.
# Copyright (C) 2026 Carol and Josh (jhdrummer3).
import json, math, os, re, sys
import numpy as np, soundfile as sf
from scipy.signal import resample_poly
from build_voices import KModel, KPipeline, R, band, room
lines = json.load(open(sys.argv[1])); out = sys.argv[2]; clap = sf.read(os.path.join(out, "../sfx/clap.flac"))[0]
part, parts = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (0, 1)
BEAT = int(.27 * R); SPEED = float(os.environ.get("REDO_SPEED", 1.05))   # slower makes a hard name clearer
#        voice, pitch, place from left to right
SQUAD = [("af_heart", 1.06, -.6), ("af_bella", 1.03, -.3), ("af_sarah", 1.1, .1), ("af_nova", 1.08, .4), ("am_puck", 1.04, .65), ("af_heart", 1.15, .25)]
K = os.environ["KOKORO"]; pipe = KPipeline(lang_code="a", repo_id="hexgrad/Kokoro-82M", model=KModel(repo_id="hexgrad/Kokoro-82M", config=K + "/config.json", model=K + "/kokoro-v1_0.pth").eval()); made = {}
def one(text, voice, pitch, speed):
    x = np.concatenate([r.audio.numpy() for r in pipe(text.replace("Sona", "[Sona](/sˈOnə/)"), voice=f"{K}/voices/{voice}.pt", speed=speed / pitch)])
    k = np.flatnonzero(np.abs(x) > .05 * np.abs(x).max()); x = x[max(0, k[0] - 120):k[-1] + 1200].astype(float); x[-600:] *= np.linspace(1, 0, 600)
    return resample_poly(x, 200, int(round(100 * pitch)))
def shout(text):
    """All the voices say it, each at the speed that makes them end together."""
    if text in made: return made[text]
    first = [one(text, v, p, SPEED) for v, p, _ in SQUAD]; goal = np.median([len(x) for x in first]); parts_ = []
    for (v, p, side), x in zip(SQUAD, first):
        if abs(len(x) / goal - 1) > .04: x = one(text, v, p, SPEED * len(x) / goal)
        parts_.append((x / np.sqrt((x ** 2).mean()) * (2 if not parts_ else .8), side * (.3 if not parts_ else 1)))   # the first voice leads
    y = np.zeros((max(len(x) for x, _ in parts_) + 1500, 2))
    for n, (x, side) in enumerate(parts_):
        d = (n * 311) % (900 if SPEED > 1 else 400); y[d:d + len(x), 0] += x * min(1, 1 - side); y[d:d + len(x), 1] += x * min(1, 1 + side)
    made[text] = y; return y
def chant(text):
    at, put = 0, []; text = re.sub(r"\bGo, ", "Go! ", text)   # the name gets a beat of its own
    for piece in re.findall(r"\([^)]*\)|[^!?.(]+[!?.]", text):
        piece = piece.strip()
        if piece[0] == "(":
            for _ in piece.split(","): put.append((clap * 4.2, at)); at += BEAT
            at = 2 * BEAT * math.ceil(at / (2 * BEAT)); continue
        x = shout(piece); put.append((x, at)); at += 2 * BEAT * math.ceil((len(x) - 3500) / (2 * BEAT))
    y = np.zeros((max(a + len(x) for x, a in put), 2))
    for x, a in put: y[a:a + len(x)] += x
    y = np.stack([room(band(y[:, c], 150, 11000), [(.07 + .01 * c, .4), (.16, .25)], .3) for c in (0, 1)], 1)
    y = np.tanh(y / np.sqrt((y ** 2).mean()) * .19) * .95; n = int(.05 * R); y[-n:] *= np.linspace(1, 0, n)[:, None]
    return np.round(y * 32767) / 32768
redo = os.environ.get("REDO", "").split()
for i in [i for i in sorted(lines) if i.startswith("h_") and (i in redo if redo else not os.path.exists(f"{out}/{i}.flac"))][part::parts]:
    sf.write(f"{out}/.{i}.part.flac", chant(lines[i]), R, format="FLAC", subtype="PCM_24"); os.replace(f"{out}/.{i}.part.flac", f"{out}/{i}.flac")
print(part, "done", flush=True)
