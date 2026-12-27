# SPDX-License-Identifier: AGPL-3.0-or-later
# Football with Sona: records every line of www/lines.js into www/voices, as 24-bit, 48,000 Hz, stereo FLAC.
#   node -e 'eval(require("fs").readFileSync("www/lines.js","utf8")+";console.log(JSON.stringify(LINES))")' > lines.json
#   python3 art/build_voices.py lines.json www/voices [part parts]
# To record some lines again: REDO="p_int_1 c_big_2" (REDO_SPEED=0.95 to change the speed).
# KOKORO is a folder with config.json, kokoro-v1_0.pth and voices/ from huggingface.co/hexgrad/Kokoro-82M (Apache 2.0).
# It needs kokoro, numpy, scipy and soundfile. Finished lines are skipped.
# The cheerleaders (h_) are made by build_cheers.py.
# Copyright (C) 2026 Carol and Josh (jhdrummer3).
import json, os, re, sys
import numpy as np, soundfile as sf, torch
from scipy.signal import butter, resample_poly, sosfilt
torch.set_num_threads(2)
from kokoro import KModel, KPipeline
lines = json.load(open(sys.argv[1])); out = sys.argv[2]
part, parts = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (0, 1)
os.makedirs(out, exist_ok=True)
R = 48000
# Lines that are shouted: a little faster and higher than plain talk.
LOUD = re.compile(r"^p_(td|win|runbig|passbig|int|fumble|sack|tdrun|tdpass|tddef|bigreturn|broken|twogood|champs|bowl|ot|safety|runloss|downs)_|^p_x_(runbig|big|sackby|int|fum|tdrun|tdpass|tddef|retbig)_|^p_final|^p_good")
def cast(i):
    """voice, speed, pitch (over 1 is higher), pan (-1 left, 1 right), place"""
    if i.startswith("p_"): return ("am_michael", 1.12, 1.05, -.12, "booth") if LOUD.match(i) else ("am_michael", 1.08, 1.0, -.12, "booth")
    if i.startswith("c_"): return ("af_heart", 1.06, 1.0, .12, "booth")
    if i.startswith("r_"): return ("am_onyx", .94, 1.0, 0, "mic")
    if i.startswith("s_"): return ("am_fenrir", .9, .96, 0, "stadium")
    if i.startswith("k_"): return ("af_bella", 1.02, .97, 0, "field")
    side = {"l": -.85, "m": 0, "r": .85}.get(i.split("_")[-2], 0)
    if i.startswith("q_hut"): return ("am_puck", 1.05, 1.0, 0, "field")
    if i.startswith("q_opphut"): return ("am_echo", 1.05, .95, 0, "field")
    if i.startswith("q_open") or i.startswith("q_cov"): return ({"l": "am_eric", "m": "am_puck", "r": "am_liam"}[i.split("_")[-2]], 1.2, 1.06, side, "field")
    if i.startswith("j_"): return ("af_sarah", 1.08, 1.05, side, "field")
    return ("am_eric", 1.25, 1.04, side, "field")
def band(x, lo, hi): return sosfilt(butter(2, [lo, hi], "band", fs=R, output="sos"), x)
def room(x, delays, wet):
    y = np.concatenate([x, np.zeros(int(R * (max(d for d, _ in delays) + .05)))]); z = y.copy()
    for d, g in delays: n = int(d * R); z[n:] += wet * g * band(y, 200, 4000)[:-n]
    return z
def place(x, where, pan):
    if where == "mic": x = room(band(x, 170, 9000) * 1.1, [(.09, .4), (.19, .2)], .3)
    if where == "stadium": x = room(band(x, 120, 9500), [(.11, .6), (.23, .4), (.37, .25)], .34)
    if where == "field": x = room(x, [(.06, .3)], .4)
    x = x / (np.sqrt((x[np.abs(x) > .02 * np.abs(x).max()] ** 2).mean()) + 1e-9) * (.17 if where != "field" else .2)
    x = np.tanh(x) * .95
    fade = min(len(x) // 4, int(.03 * R)); x[-fade:] *= np.linspace(1, 0, fade)
    l, r = x * min(1, 1 - pan), x * min(1, 1 + pan)
    if abs(pan) > .5:   # the far ear hears it a moment later
        n = 26; l, r = (l, np.r_[np.zeros(n), r[:-n]]) if pan < 0 else (np.r_[np.zeros(n), l[:-n]], r)
    return np.stack([l, r], 1)
if __name__ == "__main__":
    K = os.environ.get("KOKORO", "kokoro"); pipe = KPipeline(lang_code="a", repo_id="hexgrad/Kokoro-82M", model=KModel(repo_id="hexgrad/Kokoro-82M", config=K + "/config.json", model=K + "/kokoro-v1_0.pth").eval()); redo = os.environ.get("REDO", "").split(); rs = float(os.environ.get("REDO_SPEED", 1))
    todo = [i for i in sorted(lines) if not i.startswith("h_") and (i in redo if redo else not os.path.exists(f"{out}/{i}.flac"))][part::parts]
    if os.environ.get("BACKWARD"): todo.reverse()
    for n, i in enumerate(todo):
        if not redo and os.path.exists(f"{out}/{i}.flac"): continue   # another recorder did it
        voice, speed, pitch, pan, where = cast(i)
        x = np.concatenate([r.audio.numpy() for r in pipe(lines[i].replace("-yard line", " yard line").replace("Sona", "[Sona](/sˈOnə/)"), voice=f"{K}/voices/{voice}.pt", speed=speed * rs / pitch)])
        k = np.flatnonzero(np.abs(x) > .012 * np.abs(x).max() + .002); x = x[max(0, k[0] - 480):k[-1] + 1400]
        x = resample_poly(x, 200, int(round(100 * pitch)))
        s = place(x.astype(np.float64), where, pan)
        s = np.round(s * 32767) / 32768   # the voice has no more detail than this; it keeps the files small
        sf.write(f"{out}/.{i}.part.flac", s, R, format="FLAC", subtype="PCM_24"); os.replace(f"{out}/.{i}.part.flac", f"{out}/{i}.flac")
        if n % 50 == 0: print(part, n, "of", len(todo), flush=True)
    print(part, "done", flush=True)
