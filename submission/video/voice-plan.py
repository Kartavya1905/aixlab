"""Places the recorded sentences and the matching shots on one timeline.
Usage: py submission/video/voice-plan.py   (writes build/voice/voice-raw.wav, build/voice/edit-voice.json, build/voice/placed.json)
The voice is only cut in silent pauses and moved. It is never sped up or generated."""
import json, subprocess, wave
import numpy as np

SR = 48000
src = wave.open("submission/video/AIxLab_Voiceover.wav")
voice = np.frombuffer(src.readframes(src.getnframes()), np.int16).astype(np.float32) / 32768

# 1. Spoken parts, in seconds of the recording: the gaps between measured silences.
sil = [tuple(map(float, l.split())) for l in open("build/voice/sil.txt")]
spoken = [(sil[i][1], sil[i + 1][0]) for i in range(len(sil) - 1)]
between = lambda a, b: [c for c in spoken if a <= c[0] < b]
order = (between(0, 54) + between(68, 74)                  # the scoring sentence, while the scores are typed
         + between(54, 68) + between(74, 82)
         + [(116.95, 118.42)] + between(118.9, 124)        # "illustrative scores", while the numbers are shown
         + between(82, 107.5)
         + [(107.85, 110.02), (114.70, 116.62)]            # without the misread "4.1": the screen shows 14.1
         + between(124, 273))
gap_before = {22.65: 1.8, 68.61: 0.9, 54.51: 0.9, 74.35: 0.9, 116.95: 0.7, 82.59: 0.9, 114.70: 0.12, 124.17: 1.3, 188.26: 0.9, 199.31: 1.5, 206.91: 0.9, 213.06: 0.7, 227.96: 1.1, 260.66: 1.0}

# 2. Place them one after another, keeping the recorded pauses between 0.35 and 0.95 seconds.
at, placed, last = 1.2, [], None
for a, b in order:
    key = next((k for k in gap_before if abs(k - a) < 0.05), None)
    if last is not None:
        at += gap_before[key] if key else min(0.95, max(0.35, a - last))
    placed.append((round(at, 3), a, b)); at += b - a; last = b
def when(t):
    for p, a, b in placed:
        if a - 0.05 <= t <= b + 0.05: return p + t - a
    raise ValueError(t)

# 3. Where each of the 34 shots starts, as a moment in the recording. "lead" seconds before the word.
starts = [None, 14.10, 22.65, 25.20, 28.70, 36.39, 45.97, 68.61, 54.51, 74.35, 116.95, 82.59, 92.75, 102.88, 124.17, 128.03, 133.47, 140.85, 147.00,
          151.98, 159.45, 167.69, 171.20, 178.69, 188.26, 191.70, 195.90, 199.31, 202.60, 208.90, 223.55, 227.96, 243.16, 260.66]
lead = {2: 1.5, 14: 0.9}
edit = json.load(open("build/video/edit-v3.json", encoding="utf8")); fade = edit["fade"]; seg = edit["segments"]
assert len(starts) == len(seg)
begin = [0.0] + [when(t) - lead.get(i + 1, 0.35) for i, t in enumerate(starts[1:])]
end = at + 1.6
for i, s in enumerate(seg):
    length = round((begin[i + 1] - begin[i] + fade) if i + 1 < len(seg) else end - begin[i], 3)
    if "card" in s: s["length"] = length; continue
    speed = s.get("speed", 1); have = (s["to"] - s["from"]) / speed; note = ""
    if have > length:                                      # too long: trim the waiting time (the approve click is at the end)
        if i == 14: s["from"] = round(s["to"] - length * speed, 3)
        else: s["to"] = round(s["from"] + length * speed, 3)
        note = f"trim {have - length:.1f}"
    elif length - have > 0.02: s["freeze"] = round(length - have, 3); note = f"still {s['freeze']:.1f}"
    print(f"{i:2} {begin[i]:6.1f} {length:5.1f} {note:10} {s['caption'][:50]}")
json.dump(edit, open("build/voice/edit-voice.json", "w", encoding="utf8"), ensure_ascii=False)
json.dump({"total": end, "begin": begin, "placed": placed}, open("build/voice/placed.json", "w"))

# 4. Write the unprocessed voice track, with quiet room sound from the recording in the pauses.
n = int(end * SR); room = voice[int(271.6 * SR):int(272.8 * SR)]; loop = np.concatenate([room, room[::-1]])
out = np.tile(loop, n // len(loop) + 1)[:n].copy(); f = int(0.02 * SR); ramp = np.linspace(0, 1, f)
for p, a, b in placed:
    pad = 0.0 if a == 114.70 else 0.09; tail = 0.0 if b == 110.02 else 0.12
    x = voice[int((a - pad) * SR):int((b + tail) * SR)].copy(); x[:f] *= ramp; x[-f:] *= ramp[::-1]
    i = int((p - pad) * SR); out[i:i + len(x)] = x
with wave.open("build/voice/voice-raw.wav", "wb") as w:
    w.setnchannels(1); w.setsampwidth(3); w.setframerate(SR)
    q = (np.clip(out, -1, 1) * 8388607).astype("<i4"); w.writeframes(q.view(np.uint8).reshape(-1, 4)[:, :3].tobytes())
print("total", round(end, 2))
