#!/usr/bin/env python3
"""Original soundtrack for the Elevenses demo video (elevenses-demo.mp4).

Everything is synthesised here from sine waves and noise: no samples and no licensed
music, so the track can be used anywhere. The sound effects are timed to the same
moments as video.cjs (typing, tile flips, chimes, whooshes), so keep the two in step
if the video's timings change.

  pip install numpy scipy
  python3 soundtrack.py        writes soundtrack.wav (48 kHz stereo, 28.4 s)

Then `node video.cjs` (or the ffmpeg line in its README section) adds it to the video.
"""
import os
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt

SR = 48000
DUR = 28.4
N = int(round(SR * DUR))
BEAT = 0.5                 # 120 bpm
BAR = 4 * BEAT
EIGHTH = BEAT / 2
HERE = os.path.dirname(os.path.abspath(__file__))
rng = np.random.default_rng(11)


def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def tt(n): return np.arange(n) / SR
def noise(n): return rng.standard_normal(n)
def sos(kind, f, order=2): return butter(order, f, kind, fs=SR, output='sos')
def hp(x, f, order=2): return sosfilt(sos('highpass', f, order), x)
def lp(x, f, order=2): return sosfilt(sos('lowpass', f, order), x)
def bp(x, lo, hi, order=2): return sosfilt(sos('bandpass', [lo, hi], order), x)


class Bus:
    def __init__(self): self.l, self.r, self.sl, self.sr = (np.zeros(N) for _ in range(4))

    def add(self, sig, at, gain=1.0, pan=0.0, send=0.0):
        """Mix a mono signal (or an (l, r) pair) in at `at` seconds. `send` feeds the reverb."""
        i = int(round(at * SR))
        if i >= N: return
        if isinstance(sig, tuple): l, r = sig
        else:
            a = (np.clip(pan, -1, 1) + 1) * np.pi / 4
            l, r = sig * np.cos(a) * np.sqrt(2), sig * np.sin(a) * np.sqrt(2)
        if i < 0: l, r, i = l[-i:], r[-i:], 0
        m = min(len(l), N - i)
        self.l[i:i + m] += l[:m] * gain
        self.r[i:i + m] += r[:m] * gain
        if send:
            self.sl[i:i + m] += l[:m] * gain * send
            self.sr[i:i + m] += r[:m] * gain * send


PAD, BASS, ARP, DRUMS, SFX = Bus(), Bus(), Bus(), Bus(), Bus()


# ---------- Instruments ----------
def saw(f, n, bright, ph):
    t, x = tt(n), np.zeros(n)
    for k in range(1, 17):
        if k * f > 9000: break
        x += (1 / k) * np.exp(-(k - 1) / bright) * np.sin(2 * np.pi * k * f * t + ph * k)
    return x


def pad_chord(notes, dur, att=0.5, rel=0.9, bright=2.5, det=0.005):
    n = int((dur + rel) * SR); t = tt(n)
    e = np.minimum(t / att, 1) ** 1.5 * np.where(t < dur, 1, np.exp(-(t - dur) / (rel / 4)))
    l, r = np.zeros(n), np.zeros(n)
    for m in notes:
        f = hz(m)
        l += saw(f * (1 - det), n, bright, rng.uniform(0, 6)) + saw(f * (1 + det * .4), n, bright, rng.uniform(0, 6))
        r += saw(f * (1 + det), n, bright, rng.uniform(0, 6)) + saw(f * (1 - det * .4), n, bright, rng.uniform(0, 6))
    return l * e / len(notes), r * e / len(notes)


def bass(f, dur):
    n = int((dur + 0.06) * SR); t = tt(n)
    e = np.minimum(t / 0.004, 1) * np.where(t < dur, np.exp(-t * 1.5), np.exp(-dur * 1.5) * np.exp(-(t - dur) / 0.015))
    x = np.sin(2 * np.pi * f * t)
    for k in range(2, 8): x += (0.6 / k) * np.sin(2 * np.pi * k * f * t) * np.exp(-t * 2.5 * k)
    return np.tanh(1.4 * x) * e


def pluck(f, dur=0.6, bright=1.0):
    n = int(dur * SR); t, x = tt(n), np.zeros(n)
    for k in range(1, 9):
        if k * f > 12000: break
        x += (1 / k ** 1.4) * np.sin(2 * np.pi * k * f * t) * np.exp(-t * (5 + 4 * k / bright))
    return x * np.minimum(t / 0.003, 1)


def marimba(f, dur=0.9, bright=1.0):
    n = int(dur * SR); t = tt(n)
    x = (np.sin(2 * np.pi * f * t) * np.exp(-t * 6)
         + 0.35 * bright * np.sin(2 * np.pi * 3.93 * f * t) * np.exp(-t * 22)
         + 0.12 * bright * np.sin(2 * np.pi * 9.2 * f * t) * np.exp(-t * 55))
    return x * np.minimum(t / 0.002, 1)


def bell(f, dur=2.6, fast=1.0):
    n = int(dur * SR); t, x = tt(n), np.zeros(n)
    for r, a, d in [(1, 1, 1.6), (2.0, .45, 2.4), (3.0, .25, 3.6), (4.16, .18, 5.5), (5.43, .12, 8)]:
        x += a * np.sin(2 * np.pi * f * r * t + rng.uniform(0, 6)) * np.exp(-t * d * fast)
    return x * np.minimum(t / 0.003, 1)


def kick():
    n = int(0.45 * SR); t = tt(n)
    ph = 2 * np.pi * np.cumsum(48 + 110 * np.exp(-t * 28)) / SR
    x = np.sin(ph) * np.exp(-t * 7.5) + 0.2 * bp(noise(n), 2000, 7000) * np.exp(-t * 300)
    return np.tanh(1.3 * x)


def clap():
    n = int(0.35 * SR); t = tt(n); e = np.zeros(n)
    for d in (0, 0.011, 0.022): e += (t >= d) * np.exp(-np.maximum(t - d, 0) * 180)
    e += (t >= 0.03) * 0.5 * np.exp(-np.maximum(t - 0.03, 0) * 22)
    return bp(noise(n), 900, 4000) * e


def hat(open_=False):
    n = int((0.25 if open_ else 0.06) * SR); t = tt(n)
    return hp(noise(n), 7000, 4) * np.exp(-t * (14 if open_ else 70))


def crash(dur=1.4):
    n = int(dur * SR); t = tt(n)
    return bp(noise(n), 4000, 11000) * np.exp(-t * 3.8)


def boom(f=hz(29), dur=1.6):
    n = int(dur * SR); t = tt(n)
    return np.sin(2 * np.pi * np.cumsum(f * (1 + 0.6 * np.exp(-t * 18))) / SR) * np.exp(-t * 2.2) * np.minimum(t / 0.005, 1)


def tap(f=2400):
    n = int(0.05 * SR); t = tt(n)
    return 0.6 * bp(noise(n), 1800, 7000) * np.exp(-t * 220) + 0.5 * np.sin(2 * np.pi * f * t) * np.exp(-t * 160)


def tick(f=3000):
    n = int(0.04 * SR); t = tt(n)
    return np.sin(2 * np.pi * f * t) * np.exp(-t * 300) + 0.5 * bp(noise(n), 3000, 9000) * np.exp(-t * 400)


def boop(f0, f1, dur=0.2):
    n = int(dur * SR); t = tt(n)
    return np.sin(2 * np.pi * np.cumsum(f0 * (f1 / f0) ** (t / dur)) / SR) * np.exp(-t * 16) * np.minimum(t / 0.003, 1)


def sweep(n, f0, f1, width=0.6):
    """Noise through a band-pass whose centre glides from f0 to f1, kept at an even level."""
    x, out, zi, B = noise(n), np.empty(n), None, 256
    for s in range(0, n, B):
        fc = f0 * (f1 / f0) ** (s / max(n - 1, 1))
        lo, hi = max(fc * (1 - width / 2), 30), min(fc * (1 + width / 2), SR * 0.45)
        c = sos('bandpass', [lo, hi])
        if zi is None: zi = np.zeros((c.shape[0], 2))
        out[s:s + B], zi = sosfilt(c, x[s:s + B], zi=zi)
        out[s:s + B] *= np.sqrt(SR / 2 / (hi - lo)) * (1000 / fc) ** 0.25
    return out


def whoosh(dur, f0, f1, peak=0.6, pan0=0.0, pan1=0.0):
    n = int(dur * SR); u = np.arange(n) / n
    e = np.where(u < peak, (u / peak) ** 2, np.clip((1 - u) / (1 - peak), 0, 1) ** 1.5)
    return sweep(n, f0, f1) * e * 0.18, pan0 + (pan1 - pan0) * u


def add_whoosh(at, dur, f0, f1, gain, peak=0.6, pan0=0.0, pan1=0.0):
    x, p = whoosh(dur, f0, f1, peak, pan0, pan1)
    SFX.add(x, at, gain, p, send=0.3)


def chime(at, notes, gain, gap=0.04, pan=0.0, dur=2.2):
    for i, m in enumerate(notes):
        SFX.add(bell(hz(m), dur), at + i * gap, gain, pan + (i - len(notes) / 2) * 0.12, send=0.6)


def eio_inv(y):  # inverse of video.cjs's easeInOutCubic
    return (y / 4) ** (1 / 3) if y < 0.5 else 1 - ((2 - 2 * y) ** (1 / 3)) / 2


# ---------- Harmony: F major, I–V–vi–IV ----------
CH = {
    'F':  dict(root=41, pad=[53, 57, 60, 64, 67], arp=[77, 81, 84, 88]),
    'C':  dict(root=36, pad=[52, 55, 60, 62, 67], arp=[72, 76, 79, 86]),
    'Dm': dict(root=38, pad=[53, 57, 60, 64], arp=[74, 77, 81, 84]),
    'Bb': dict(root=34, pad=[53, 57, 60, 62], arp=[74, 77, 81, 84]),
}
GROOVE = [(3 + i * BAR, c) for i, c in enumerate(['F', 'C', 'Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'F', 'C'])]  # 3.0 to 23.0
DRUMS_END = 22.0       # the clock scene is a breakdown

# Intro: a dark Bb pad swelling under the logo build.
PAD.add(pad_chord(CH['Bb']['pad'], 2.9, att=2.4, rel=0.6, bright=1.6), 0.0, 0.9, send=0.3)
BASS.add(bass(hz(34), 2.8) * np.linspace(0, 1, int(2.86 * SR)) ** 2, 0.1, 0.35)

for start, c in GROOVE:
    ch = CH[c]
    PAD.add(pad_chord(ch['pad'], BAR, att=0.35, rel=0.8), start - 0.12, 1.0, send=0.3)
    if start < DRUMS_END:
        for e, l, d in [(0, 0, 0.62), (3, 0, 0.2), (4, 0, 0.45), (6, 12, 0.2), (7, 7, 0.2)]:
            if start + e * EIGHTH < DRUMS_END: BASS.add(bass(hz(ch['root'] + l), d), start + e * EIGHTH, 1.0)
    # Arpeggio: full in the opening and the montage, quiet under the game scenes.
    for e in range(8):
        at = start + e * EIGHTH
        g = 1.0 if (at < 6.15 or 19.0 <= at < 22.0) else 0.28
        if at >= 22.0: continue
        m = ch['arp'][[0, 1, 2, 3, 1, 2, 3, 2][e]]
        ARP.add(pluck(hz(m)), at, g, -0.35 if e % 2 else 0.35, send=0.35)

# Breakdown (clock) and the end card.
PAD.add(pad_chord(CH['Bb']['pad'], 2.0, att=0.6, rel=0.7, bright=1.8), 22.9, 1.0, send=0.4)
BASS.add(bass(hz(34), 1.9) * 0.6, 23.0, 1.0)
PAD.add(pad_chord(CH['F']['pad'] + [72], 3.0, att=0.08, rel=0.9, bright=3.0), 25.0, 1.15, send=0.45)
BASS.add(bass(hz(41), 3.0), 25.0, 1.0)
for i, m in enumerate([77, 81, 84, 88, 91, 88, 84]):
    ARP.add(bell(hz(m), 1.8, 1.4), 25.5 + i * BEAT * 0.75, 0.5, -0.4 + 0.13 * i, send=0.6)

# Drums: kick on 1, the and of 2, and 3; claps on 2 and 4; hats on the eighths.
kicks = []
for start, _ in GROOVE:
    for e in range(8):
        at = start + e * EIGHTH
        if at >= DRUMS_END: break
        if e in (0, 3, 4): DRUMS.add(kick(), at, 1.0); kicks.append(at)
        if e in (2, 6): DRUMS.add(clap(), at, 0.55, send=0.35)
        open_ = e == 7 and int((start - 3) / BAR) % 2 == 1
        DRUMS.add(hat(open_), at, (0.16 if e % 2 else 0.09) * (1.4 if open_ else 1), 0.25 if e % 2 else -0.15)
DRUMS.add(crash(), 3.0, 0.12, send=0.3)
DRUMS.add(kick(), 25.0, 1.0); kicks.append(25.0)
DRUMS.add(crash(2.4), 25.0, 0.11, send=0.4)
DRUMS.add(boom(), 25.0, 0.5)

# Sidechain: pads, bass and arpeggio duck under each kick for a gentle pulse.
duck = np.ones(N)
for k in kicks:
    i = int(k * SR); n = min(int(0.4 * SR), N - i); t = tt(n)
    duck[i:i + n] *= 1 - 0.5 * np.exp(-t / 0.12) * np.minimum(t / 0.006, 1)

# ---------- Sound effects, timed to video.cjs ----------
# Logo build.
SFX.add(boop(170, 330), 0.1, 0.45, send=0.3)                      # cup appears
add_whoosh(0.3, 0.5, 2500, 6000, 0.10)                               # saucer
add_whoosh(0.88, 0.26, 5000, 1000, 0.22, peak=0.85)                  # pencil drops in
SFX.add(bell(2350, 0.7, 3.0), 1.10, 0.18, 0.15, send=0.5)           # pencil clinks the cup
for k in range(1, 11):                                               # the 11 rolls up
    SFX.add(tick(2300 + 70 * k), 0.55 + eio_inv(k / 11) * 1.2, 0.16, 0.12 * (-1) ** k)
chime(1.75, [77, 81, 84, 89], 0.30)                                  # "11" locks in
for i, m in enumerate([77, 79, 81, 84, 86, 89, 91, 93, 96]):         # "Elevenses" rises
    SFX.add(bell(hz(m), 0.9, 2.0), 1.45 + i * 0.05, 0.045, -0.6 + 0.15 * i, send=0.6)
add_whoosh(1.3, 0.8, 900, 2600, 0.06, peak=0.5)                      # steam
add_whoosh(2.2, 0.8, 300, 6000, 0.30, peak=0.97)                     # lift into the drop

# Eleven puzzles: icons collapse, the phone arrives.
add_whoosh(5.72, 0.5, 900, 4000, 0.22, peak=0.85)
add_whoosh(6.15, 0.75, 2600, 450, 0.24, peak=0.25)

# Inkling.
INK = [('crane', 'ppaaa', 6.6), ('pilot', 'aapaa', 7.55), ('lurch', 'ccccc', 8.5)]
for word, states, t0 in INK:
    for c in range(5):
        SFX.add(tap(2200 + 90 * c), t0 + c * 0.06, 0.55, -0.3 + 0.15 * c)
        at, s = t0 + 0.34 + c * 0.1 + 0.18, states[c]
        if s == 'a': SFX.add(marimba(hz(57), 0.5, 0.4), at, 0.32, -0.3 + 0.15 * c, send=0.2)
        elif s == 'p': SFX.add(marimba(hz(72)), at, 0.34, -0.3 + 0.15 * c, send=0.25)
        else: SFX.add(marimba(hz([77, 81, 84, 89, 93][c])), at, 0.36, -0.3 + 0.15 * c, send=0.3)
chime(9.75, [81, 84, 89], 0.24, gap=0.05)                            # "Brilliant!"

# Quartets.
add_whoosh(10.2, 0.6, 1500, 600, 0.16, pan0=0.6, pan1=-0.4)
for at, m in zip([11.0, 11.18, 11.36, 11.54], [72, 74, 77, 79]):
    SFX.add(marimba(hz(m)), at, 0.36, send=0.25)
SFX.add(tap(1800), 11.8, 0.6)
SFX.add(marimba(hz(84)), 11.8, 0.16, send=0.25)
add_whoosh(11.95, 0.5, 800, 2500, 0.14)
chime(12.5, [77, 81, 84, 89], 0.26)
add_whoosh(13.15, 0.6, 2000, 500, 0.18, pan0=0.0, pan1=-0.8)

# Spokes.
add_whoosh(13.5, 0.7, 400, 2500, 0.16)
SPOKES = [('note', 14.3), ('pony', 14.75), ('poetry', 15.2), ('entropy', 15.75)]
for (w, t0), m in zip(SPOKES, [81, 84, 86, 89]):
    for i in range(len(w)): SFX.add(tap(2000 + 120 * i), t0 + i * 0.07, 0.3, -0.2 + 0.07 * i)
    SFX.add(pluck(hz(m), 0.8), t0 + len(w) * 0.07 + 0.05, 0.34, send=0.4)
for i, m in enumerate([77, 81, 84, 86, 89, 93, 96, 98]):             # Full Circle!
    SFX.add(bell(hz(m), 1.2, 1.6), 16.05 + i * 0.045, 0.10, -0.5 + 0.14 * i, send=0.6)
add_whoosh(16.0, 0.6, 600, 3000, 0.14, pan0=-0.6, pan1=0.6)

# Rebus.
add_whoosh(16.75, 0.6, 400, 2000, 0.15)
for k in range(17): SFX.add(tap(2100 + 40 * (k % 5)), 17.45 + k * 0.045, 0.42, -0.35 + 0.04 * k)
chime(18.3, [77, 81, 84], 0.24, gap=0.03)
SFX.add(bell(hz(89), 1.6), 18.4, 0.16, 0.3, send=0.5)
SFX.add(boop(600, 1200, 0.12), 18.4, 0.08)
add_whoosh(18.75, 0.5, 2000, 600, 0.12)

# Montage: a card flies in, then its line appears with a note.
for i, m in enumerate([72, 74, 77, 79, 81, 84]):
    s = 19.05 + i * 0.4
    add_whoosh(s, 1.0, 300, 3000, 0.18, peak=0.75, pan0=0.4 * (-1) ** i, pan1=0.0)
    SFX.add(marimba(hz(m), 0.8), s + 0.45, 0.3, -0.3, send=0.3)

# Clock: the minute hand passes twelve eleven times, then eleven o'clock chimes.
for k in range(1, 12):
    SFX.add(tick(3000 + 40 * k), 22.55 + eio_inv(k / 11) * 1.3, 0.2, 0.1 * (-1) ** k)
x, p = whoosh(1.3, 300, 5000, 0.97)
SFX.add(x, 22.55, 0.16, p, send=0.4)
chime(23.85, [77, 89], 0.34, gap=0.0, dur=2.6)
SFX.add(boom(hz(41), 1.2), 23.85, 0.25)
add_whoosh(24.1, 0.9, 1200, 9000, 0.18, peak=0.99)                   # swell into the end card

# End card: pills and the link pop in.
SFX.add(marimba(hz(84), 0.6), 25.6, 0.12, -0.2, send=0.3)
SFX.add(marimba(hz(89), 0.6), 25.85, 0.12, 0.2, send=0.3)

# ---------- Mix ----------
for b in (PAD, BASS):
    b.l *= duck; b.r *= duck; b.sl *= duck; b.sr *= duck
ARP.l *= 0.6 + 0.4 * duck; ARP.r *= 0.6 + 0.4 * duck
scene = 1 - 0.25 * np.clip(np.minimum((tt(N) - 6.2) / 0.4, (18.9 - tt(N)) / 0.4), 0, 1)
for b in (PAD, BASS, ARP, DRUMS):
    b.l *= scene; b.r *= scene; b.sl *= scene; b.sr *= scene
# Dotted-eighth echo on the arpeggio, crossing sides.
d = int(0.375 * SR)
for g in (0.32, 0.14):
    ARP.l[d:] += g * ARP.r[:-d].copy(); ARP.r[d:] += g * ARP.l[:-d].copy()
    d *= 2


def rms(b, lo=3.0, hi=22.0):
    i, j = int(lo * SR), int(hi * SR)
    return np.sqrt(np.mean((b.l[i:j] ** 2 + b.r[i:j] ** 2) / 2)) + 1e-12


def db(x): return 10 ** (x / 20)


# Level each stem against the groove section, then sum.
levels = {'PAD': (PAD, -27), 'BASS': (BASS, -22), 'ARP': (ARP, -29), 'DRUMS': (DRUMS, -19), 'SFX': (SFX, None)}
for name, (b, target) in levels.items():
    g = db(target) / rms(b) if target is not None else 0.54
    if os.environ.get('STEMS'): print(name, 'gain', g)
    b.l *= g; b.r *= g; b.sl *= g; b.sr *= g

ir_n = int(2.6 * SR); t = tt(ir_n)
irl = lp(noise(ir_n), 6500) * np.exp(-t * 2.6); irr = lp(noise(ir_n), 6500) * np.exp(-t * 2.6)
irl[:int(0.02 * SR)] = 0; irr[:int(0.027 * SR)] = 0
irl /= np.sqrt(np.sum(irl ** 2)); irr /= np.sqrt(np.sum(irr ** 2))
buses = [b for b, _ in levels.values()]
if os.environ.get('STEMS'):  # balance check: effect peaks against the music around them
    music = [PAD, BASS, ARP, DRUMS]
    for lo, hi, what in [(1.0, 2.0, 'logo'), (6.6, 6.95, 'typing'), (6.95, 7.6, 'flips'), (9.7, 10.2, 'toast'), (11.0, 11.7, 'selects'),
                         (14.3, 15.0, 'spokes'), (16.0, 16.6, 'full circle'), (17.45, 18.2, 'rebus typing'), (18.3, 18.9, 'rebus chime'),
                         (19.0, 21.5, 'montage'), (22.55, 23.8, 'clock ticks'), (23.85, 24.4, 'eleven bell')]:
        i, j = int(lo * SR), int(hi * SR)
        m = np.sqrt(np.mean(sum((b.l[i:j] + b.r[i:j]) / 2 for b in music) ** 2)) + 1e-9
        pk = np.abs((SFX.l[i:j] + SFX.r[i:j]) / 2).max() + 1e-9
        print(f'{what:14s} effects peak {20*np.log10(pk):6.1f}  music rms {20*np.log10(m):6.1f}  gap {20*np.log10(pk/m):5.1f} dB')
vl, vr = hp(sum(b.sl for b in buses), 250), hp(sum(b.sr for b in buses), 250)
wl, wr = fftconvolve(vl, irl)[:N], fftconvolve(vr, irr)[:N]
wg = db(-30) / (np.sqrt(np.mean((wl[int(3 * SR):int(22 * SR)] ** 2 + wr[int(3 * SR):int(22 * SR)] ** 2) / 2)) + 1e-12)

L = PAD.l + BASS.l + ARP.l + DRUMS.l + SFX.l + wl * wg
R = PAD.r + BASS.r + ARP.r + DRUMS.r + SFX.r + wr * wg
L, R = hp(L, 28), hp(R, 28)

# Fades: in over 20 ms, out from 28.0 s so the loop restarts cleanly.
t = tt(N)
fade = np.minimum(t / 0.02, 1) * np.clip((28.35 - t) / 0.35, 0, 1)
L *= fade; R *= fade

# Loudness to about -14 LUFS (what Instagram and Threads play at) with a soft limiter on peaks.
L *= db(2.0); R *= db(2.0)
th = 0.72
def limit(x):
    a = np.abs(x)
    return np.where(a > th, np.sign(x) * (th + (1 - th) * np.tanh((a - th) / (1 - th))), x)
L, R = limit(L), limit(R)
peak = max(np.abs(L).max(), np.abs(R).max())
if peak > db(-1.0): L *= db(-1.0) / peak; R *= db(-1.0) / peak

out = np.stack([L, R], axis=1)
wavfile.write(os.path.join(HERE, 'soundtrack.wav'), SR, (out * 32767).astype(np.int16))
print('wrote soundtrack.wav', f'{DUR}s', 'peak', round(20 * np.log10(max(np.abs(L).max(), np.abs(R).max())), 2), 'dBFS')
