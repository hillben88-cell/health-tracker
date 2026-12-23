"""Dollop food renderer: vessels, sauces, grains, noodles, and the little language dishes.py is written in."""
import re, math, os, sys
import numpy as np
import kit
from kit import *
from foods import ING, U, I, _swirlcone, _flat

SURF = dict(tomato='e5462b', butter='f6c544', pink='f3a9b6', sky='9ecbe8', cobalt='2f55d4', forest='1f5b41', pistachio='bcd59a', lilac='bfaeec', clay='cf7a52', oat='eaddc6',
            ink='26272c', coral='f58a6c', mint='a5dcc6', plum='6b2f55', sand='e2bf8f', lemon='f9dc6b', teal='1f7f82', white='f3f1ec')

# ------------------------------------------------------------------ vessels
def _interp(pl, prof, sq=0, ay=1.0, cx=0, cy=0):
    """Height field for the inside of a turned vessel."""
    prof = np.asarray(prof, float); o = np.argsort(prof[:, 0]); r, z = prof[o, 0], prof[o, 1]
    def f(X, Y):
        x = X - cx; y = (Y - cy) / ay; q = np.hypot(x, y) if not sq else (np.abs(x) ** sq + np.abs(y) ** sq) ** (1 / sq)
        return np.where(q <= r[-1], np.interp(q, r, z), 0)
    return f

def vessel(pl, kind, glaze='glaze', s=1.0, at=(0, 0), main=True):
    o = (at[0], at[1], 0); sq = 0; ay = 1.0; add = lambda p: pl.add(xf(p, None, 1, o))
    if kind == 'bowl':
        inn = smooth_prof([(1.0, .5), (.95, .4), (.84, .2), (.6, .07), (.3, .045), (.001, .04)]); out = smooth_prof([(.42, .0), (.5, .02), (.78, .1), (.97, .32), (1.03, .5), (1.015, .52), (1.0, .5)]); fill = (.92, .34)
    elif kind == 'pasta':
        inn = smooth_prof([(1.08, .2), (1.0, .19), (.84, .165), (.74, .1), (.62, .04), (.3, .03), (.001, .03)]); out = smooth_prof([(.5, 0), (.6, .01), (.82, .1), (1.09, .17), (1.1, .19), (1.08, .2)]); fill = (.76, .12)
    elif kind == 'plate':
        inn = smooth_prof([(1.09, .13), (1.03, .1), (.92, .055), (.8, .04), (.4, .035), (.001, .035)]); out = smooth_prof([(.6, 0), (.8, .005), (1.0, .06), (1.1, .115), (1.105, .13), (1.09, .13)]); fill = (.86, .05)
    elif kind == 'pan':
        inn = smooth_prof([(1.02, .22), (.98, .17), (.94, .06), (.9, .035), (.5, .03), (.001, .03)]); out = [(.0, 0), (.9, 0), (.98, .05), (1.05, .2), (1.045, .225), (1.02, .22)]; fill = (.93, .1); glaze = 'iron' if glaze == 'glaze' else glaze
        h = tube([[0, 1.0, .19], [0, 1.25, .21], [0, 1.7, .22], [0, 1.9, .22]], [.08, .07, .085, .09], 16, glaze, flat=.35); add(xf(h, rotz(-.62)))
    elif kind == 'pot':
        inn = smooth_prof([(1.0, .56), (.97, .5), (.95, .2), (.88, .06), (.5, .04), (.001, .04)]); out = smooth_prof([(.0, 0), (.85, 0), (.96, .06), (1.04, .3), (1.06, .54), (1.03, .575), (1.0, .56)]); fill = (.965, .4)
        for a in (.45, .45 + math.pi):
            th = np.linspace(-1.35, 1.35, 16); add(xf(tube(np.stack([.97 + .2 * np.cos(th), .22 * np.sin(th), np.full(16, .46)], 1), .042, 10, glaze), rotz(a)))
    elif kind in ('dish', 'oval', 'tray', 'tin'):
        sq, ay = dict(dish=(5, .76), oval=(2.3, .72), tray=(9, .78), tin=(9, .5))[kind]; hh = dict(dish=.34, oval=.28, tray=.1, tin=.4)[kind]
        inn = smooth_prof([(1.06, hh), (1.0, hh - .02), (.95, .07), (.9, .035), (.5, .03), (.001, .03)]); out = [(.0, 0), (.92, 0), (.98, .04), (1.07, hh - .03), (1.12, hh), (1.115, hh + .02), (1.06, hh)]; fill = (.965, hh * .62)
    elif kind == 'board':
        p = xf(rbox(1.18, .86, .045, .04, 20, 'wood'), None, 1, (0, 0, .045)); add(p); pl.hset(lambda X, Y: np.where((np.abs(X) < 1.18) & (np.abs(Y) < .86), .09, 0)); pl.fillr, pl.level, pl.ay, pl.sq = .95, .09, .72, 5; return
    elif kind == 'roundboard':
        add(lathe(smooth_prof([(1.08, .0), (1.1, .045), (1.07, .09), (1.0, .092), (.5, .092), (.001, .092)]), 90, 'wood')); pl.hset(lambda X, Y: np.where(np.hypot(X, Y) < 1.08, .092, 0)); pl.fillr, pl.level = .92, .092; return
    elif kind == 'none': pl.fillr, pl.level = 1.0, 0; return
    elif kind == 'ramekin':
        inn = smooth_prof([(1.0, .62), (.97, .55), (.93, .3), (.85, .08), (.001, .06)]); out = [(.0, 0), (.85, 0), (.95, .04), (1.05, .6), (1.04, .63), (1.0, .62)]; fill = (.955, .48)
    elif kind == 'glass':
        inn = smooth_prof([(.8, .95), (.76, .6), (.68, .2), (.6, .09), (.001, .08)]); out = [(.0, 0), (.6, 0), (.7, .1), (.82, .93), (.815, .96), (.8, .95)]; fill = (.765, .74); glaze = 'glass'
    elif kind == 'coupe':
        inn = smooth_prof([(.95, .8), (.86, .6), (.6, .4), (.001, .32)]); out = smooth_prof([(.0, 0), (.45, .02), (.07, .06), (.06, .22), (.3, .28), (.8, .5), (.97, .79), (.95, .8)]); fill = (.8, .6); glaze = 'glass'
    P = lambda q: [(r * s, z * s) for r, z in q]
    # the ring of trim on enamelware comes from t running down the outside of the profile
    a = lathe(P(out), 120, glaze, sq, ay); b = lathe(P(inn), 120, glaze, sq, ay, t=np.zeros(len(inn)));
    if glaze == 'enamel': zz = np.array(out)[:, 1]; a[3][:] = np.tile(np.where(zz > zz.max() - .035, .6, 0), 120)
    add(a); add(b); pl.hset(_interp(pl, P(inn), sq, ay, *at))
    if main: pl.fillr, pl.level, pl.sq, pl.ay = fill[0] * s, fill[1] * s, sq, ay
    return fill[0] * s, fill[1] * s, sq, ay

# ------------------------------------------------------------------ what goes in first
def _surface(pl, r, z, fn, mat, sq=0, ay=1.0, at=(0, 0), rings=70, seg=190, tfn=None, amp=1):
    p = disc(r, rings, seg, mat, sq, ay); V = p[0]; d = fn(V[:, 0], V[:, 1]); q = np.tile(np.linspace(1, 0, rings), seg); d = d * np.clip((1 - q) * 9, 0, 1) if amp else d
    V[:, 2] = z + d; p[3] = np.clip(tfn(d) if tfn else .5 + d * 8, 0, 1); o = getattr(pl, 'org', (0, 0)); V[:, 0] += at[0] + o[0]; V[:, 1] += at[1] + o[1]; pl.add(p); i, j = pl.cell(V[:, :2]); np.maximum.at(pl.H, (i, j), V[:, 2])

def sauce(c1, c2=None, oil=None, bump=.025, scale=3.2, gloss=1.0, cov=.32, up=0, r=None, at=None):
    def f(pl):
        c = c2 or mixhex(c1, 'ffffff', .12); n = f'sauce_{c1}_{c}_{oil}'; defmat(n, [(0, mixhex(c1, '000000', .18)), (.5, c1), (1, c)], rough=.3 - .16 * gloss, coat=.75 * gloss, sss=.05, var=0, spots=(oil, 7, cov, .12) if oil else (mixhex(c1, c, .8), 4, .4, .5), bump=(.25, 14))
        s = int(pl.rng.integers(0, 999)); R = r or pl.fillr; pl.wet = c1 if r is None else getattr(pl, 'wet', None)
        _surface(pl, R, pl.level + up, lambda x, y: bump * fbm(np.stack([x, y, 0 * x + s], 1), scale, 4, s), n, pl.sq if not r else 0, pl.ay if not r else 1, at or (0, 0), tfn=lambda d: .5 + d / max(bump, 1e-6) * .9)
    return f
def puddle(c1, c2=None, r=.6, oil=None, at=(0, 0), h=.02, cov=.3):
    """A spoonful of sauce spread on a plate, with a soft irregular edge."""
    def f(pl):
        c = c2 or mixhex(c1, 'ffffff', .15); n = f'pud_{c1}_{c}_{oil}'; defmat(n, [(0, c1), (1, c)], rough=.2, coat=.6, sss=.1, var=0, spots=(oil, 8, cov, .1) if oil else None); s = int(pl.rng.integers(0, 999)); th = np.linspace(0, TAU, 110, endpoint=False); k = np.linspace(.001, 1, 34)
        R = r * (1 + .09 * np.sin(th * 2 + s) + .06 * np.sin(th * 3 + s * 2) + .03 * np.sin(th * 7 + s)); X = (k[:, None] * R * np.cos(th)).ravel() + at[0]; Y = (k[:, None] * R * np.sin(th)).ravel() + at[1]; K = np.repeat(k, 110); i, j = pl.cell(np.stack([X, Y], 1)); b = pl.H[i, j]
        sw = .5 + .5 * np.sin(K * 17 - np.tile(th, 34) * 1 + s); Z = b + h * (1 - K ** 7) * (.72 + .5 * sw) + .002 - .006 * (K > .99); pl.add(part(np.stack([X, Y, Z], 1), grid_faces(34, 110, wrap_v=True), t=sw, mat=n)); np.maximum.at(pl.H, (i, j), Z)
    return f
def dip(c1, c2=None, oil=None, h=.09, turns=2.2, up=0):
    """A thick dip swirled with the back of a spoon; oil pools in the groove."""
    def f(pl):
        c = c2 or mixhex(c1, 'ffffff', .25); n = f'dip_{c1}'; defmat(n, [(0, mixhex(c1, '000000', .06)), (1, c)], rough=.38, coat=.2, sss=.12, var=0, bump=(.35, 30)); R = pl.fillr; g = lambda x, y: h * (.5 + .5 * np.sin(np.hypot(x, y) / R * TAU * turns - np.arctan2(y, x))) * np.clip(np.hypot(x, y) / R * 4, 0, 1) ** .5 * (1 - .4 * np.hypot(x, y) / R) + .012 * fbm(np.stack([x, y, 0 * x], 1), 7, 3, 4)
        _surface(pl, R, pl.level + up, g, n, pl.sq, pl.ay, tfn=lambda d: d / h)
        if oil: m = f'oil_{oil}'; defmat(m, oil, rough=.04, coat=1, var=0, sss=.1); _surface(pl, R * .8, pl.level + up + h * .2, lambda x, y: 0 * x + .004 * fbm(np.stack([x, y, 0 * x], 1), 5, 2, 2) - .12 * h * (np.hypot(x, y) / R) ** 4, m, pl.sq, pl.ay, amp=0)
    return f
def bake(c1, c2, c3=None, bump=.05, scale=4.5, up=.03, cov=.4, gloss=.5):
    """A baked, bubbled top: browner on the peaks."""
    def f(pl):
        n = f'bake_{c1}_{c2}'; c = c3 or mixhex(c2, '000000', .4); defmat(n, [(0, mixhex(c1, 'ffffff', .1)), (.45, c1), (.75, c2), (1, c)], rough=.5 - .25 * gloss, coat=.5 * gloss, var=0, spots=(c2, 5, cov, .4), bump=(.6, 24)); s = int(pl.rng.integers(0, 999))
        _surface(pl, pl.fillr, pl.level + up, lambda x, y: bump * fbm(np.stack([x, y, 0 * x + s], 1), scale, 5, s), n, pl.sq, pl.ay, tfn=lambda d: .5 + d / bump * .8)
    return f
def mashtop(c1='f1dc9e', c2='c9832c', up=.03):
    """Potato topping, forked into ridges and browned."""
    def f(pl):
        n = f'mash_{c1}'; defmat(n, [(0, c1), (.55, mixhex(c1, c2, .3)), (.85, c2), (1, mixhex(c2, '000000', .4))], rough=.5, coat=.15, var=0, bump=(.5, 26))
        g = lambda x, y: .05 * np.abs(np.sin(y * 17 + 1.2 * np.sin(x * 3.2) + 1.5 * fbm(np.stack([x, y, 0 * x], 1), 1.8, 2, 3))) + .05 * fbm(np.stack([x, y, 0 * x], 1), 3, 3, 5); _surface(pl, pl.fillr, pl.level + up, g, n, pl.sq, pl.ay, rings=120, seg=260, tfn=lambda d: d * 11)
    return f
def lid(mat='pastry', h=.16, slits=5, crimp=True):
    """A domed pastry lid."""
    def f(pl):
        sq, ay, R = pl.sq, pl.ay, pl.fillr * 1.05; q = lambda x, y: np.hypot(x, y / ay) / R if not sq else (np.abs(x) ** sq + np.abs(y / ay) ** sq) ** (1 / sq) / R
        def g(x, y): a = np.arctan2(y, x); k = q(x, y); z = h * (1 - np.clip(k, 0, 1) ** 4) + .015 * fbm(np.stack([x, y, 0 * x], 1), 3, 3, 7); z = z + (.035 * np.exp(-((k - .93) / .05) ** 2) * (.6 + .7 * np.cos(a * 44)) if crimp else 0); return z - sum(.05 * np.exp(-(((x * math.cos(t) + y * math.sin(t)) - .3) / .13) ** 2 - ((-x * math.sin(t) + y * math.cos(t)) / .018) ** 2) for t in np.arange(slits) * TAU / max(slits, 1))
        _surface(pl, R, pl.level + .06, g, mat, sq, ay, rings=110, seg=300, amp=0, tfn=lambda d: d * 4)
    return f
def grains(mat, n=7000, r=None, h=.2, at=(0, 0), under=None, gl=.044, gw=.0185, power=3.2):
    """A mound of rice or grain."""
    def f(pl):
        N = int(n * min(1, (r / .8) ** 2)) if r else n; R = r or pl.fillr * .99; sq, ay = (pl.sq, pl.ay) if r is None else (0, 1); rng = pl.rng; z0 = pl.level if r is None else 0; base = under or MATS[mat]['stops'][0][1]; um = f'under_{base}'; defmat(um, mixhex(base, '000000', .06), rough=.7, var=0)
        q = lambda x, y: np.hypot(x, y / ay) / R if not sq else (np.abs(x) ** sq + np.abs(y / ay) ** sq) ** (1 / sq) / R; m = lambda x, y: h * np.clip(1 - np.clip(q(x, y), 0, 1) ** power, 0, 1) * (1 + .18 * fbm(np.stack([np.ravel(x), np.ravel(y), 0 * np.ravel(x)], 1), 3, 2, 9).reshape(np.shape(x)))
        p = disc(R, 40, 120, um, sq, ay); V = p[0]; V[:, 0] += at[0]; V[:, 1] += at[1]; i, j = pl.cell(V[:, :2]); b = np.maximum(pl.H[i, j], z0); V[:, 2] = b + m(V[:, 0] - at[0], V[:, 1] - at[1]) - .012; pl.add(p); np.maximum.at(pl.H, (i, j), V[:, 2]); snap = pl.H.copy()
        a = rng.uniform(0, TAU, N); k = np.sqrt(rng.uniform(0, 1, N)) * R; mm = np.ones(N) if not sq else (np.abs(np.cos(a)) ** sq + np.abs(np.sin(a)) ** sq) ** (-1 / sq); X = k * mm * np.cos(a) + at[0]; Y = k * mm * np.sin(a) * ay + at[1]; i, j = pl.cell(np.stack([X, Y], 1)); Z = snap[i, j] + rng.uniform(0, .03, N)
        T, F = _cube(3); T = T / np.linalg.norm(T, axis=1, keepdims=True) * [gl, gw, gw]; nv = len(T); yaw = rng.uniform(0, TAU, N); pit = rng.normal(0, .45, N); sc = rng.uniform(.8, 1.15, N); cy, sy, cp, sp = np.cos(yaw), np.sin(yaw), np.cos(pit), np.sin(pit); x = T[None, :, 0] * sc[:, None]; y = T[None, :, 1]; z = T[None, :, 2]
        x1 = x * cp[:, None] + z * sp[:, None]; z1 = -x * sp[:, None] + z * cp[:, None]; V = np.stack([x1 * cy[:, None] - y * sy[:, None] + X[:, None], x1 * sy[:, None] + y * cy[:, None] + Y[:, None], z1 + Z[:, None]], 2).reshape(-1, 3); pl.add(part(V, (F[None] + (np.arange(N) * nv)[:, None, None]).reshape(-1, 4), mat=mat)); np.maximum.at(pl.H, (i, j), Z + .01)
    return f
from kit import _cube
def nest(mat, n=170, r=None, h=.3, w=.02, flat=1.0, at=(0, 0), twirl=False, L=(1.6, 4.2)):
    """Noodles or long pasta, laid down strand by strand."""
    def f(pl):
        R = (r or pl.fillr * 1.0); rng = pl.rng; z0 = pl.level if r is None else 0
        if h: pl.hset(lambda X, Y: np.where(np.hypot(X - at[0], Y - at[1]) < R, z0 + h * .75 * np.clip(1 - (np.hypot(X - at[0], Y - at[1]) / R) ** 2.4, 0, 1), 0))
        um = f'under_{mat}'; defmat(um, mixhex(MATS[mat]['stops'][0][1], '000000', .3), rough=.6, var=0); p = disc(R * .97, 30, 90, um); V = p[0]; V[:, 0] += at[0]; V[:, 1] += at[1]; i, j = pl.cell(V[:, :2]); V[:, 2] = pl.H[i, j] - .01; pl.add(p)
        for _ in range(n):
            m = 64; a0 = rng.uniform(0, TAU); arc = rng.uniform(*L) * (1 if rng.random() < .8 else -1); u = np.linspace(0, 1, m); th = a0 + arc * u
            if twirl: c = np.zeros(2); rad = R * (rng.uniform(.12, .95) + .07 * np.sin(u * rng.uniform(2, 6) + a0))
            else: off = rng.uniform(0, .5) * R; t = rng.uniform(0, TAU); c = off * np.array([math.cos(t), math.sin(t)]); rad = R * (rng.uniform(.2, .85) + .12 * np.sin(u * rng.uniform(2, 8) + a0))
            X = c[0] + rad * np.cos(th); Y = c[1] + rad * np.sin(th); q = np.hypot(X, Y); k = np.where(q > R, R / np.maximum(q, 1e-6), 1); X = X * k + at[0]; Y = Y * k + at[1]; i, j = pl.cell(np.stack([X, Y], 1)); Z = pl.H[i, j] + w * flat; 
            for _ in range(3): Z = np.maximum(Z * .5, np.convolve(np.pad(Z, 3, 'edge'), np.ones(7) / 7, 'valid'))
            pl.add(tube(np.stack([X, Y, Z], 1), w, 7, mat, flat=flat, cap=False)); np.maximum.at(pl.H, (i, j), Z + w * flat * .55)
    return f
def drizzle(c, n=3, w=.014, r=None, zig=False, at=(0, 0), gloss=1):
    def f(pl):
        m = f'driz_{c}'; defmat(m, c, rough=.12 if gloss else .4, coat=.8 * gloss, sss=.12, var=0); R = r or pl.fillr * .8; rng = pl.rng
        for q in range(n):
            u = np.linspace(0, 1, 150)
            if zig: x = -R + 2 * R * u; y = .72 * np.sqrt(np.clip(R * R - x * x, .004, None)) * np.sin(u * 40) ; X, Y = x + at[0], y + at[1]
            else: a = rng.uniform(0, TAU); X = R * (.62 * np.cos(u * 5 + a) + .3 * np.sin(u * 11 + a * 2)) + at[0]; Y = R * (.62 * np.sin(u * 5 + a * 1.3) + .3 * np.cos(u * 9 + a)) * pl.ay + at[1]
            i, j = pl.cell(np.stack([X, Y], 1)); Z = pl.H[i, j]; Z = np.convolve(np.pad(Z, 2, 'edge'), np.ones(5) / 5, 'valid') + w * .3; pl.add(tube(np.stack([X, Y, Z], 1), w * (1 + .5 * vnoise(np.stack([u * 14, u * 0, u * 0 + q], 1), 3)), 8, m, flat=.7)); np.maximum.at(pl.H, (i, j), Z + w * .3)
    return f
def pools(c, n=9, s=.05, r=None):
    """Droplets of oil or sauce."""
    def f(pl):
        m = f'pool_{c}'; defmat(m, c, rough=.06, coat=1, sss=.1, var=0)
        for x, y in pl.spots(n, r): q = s * pl.rng.uniform(.4, 1.5); pl.drop([ball(q, 7, m, 1.15, 1, .22)], x, y, tilt=0, sink=q * .1, soft=60)
    return f
def side(kind='bowl', glaze='glaze', s=.36, at=(1.0, -.75), fill=None, items=''):
    """A little dish of something, on the table or on the board."""
    def f(pl):
        keep = (pl.fillr, pl.level, pl.sq, pl.ay, getattr(pl, 'wet', None)); base = pl.at(*at); n = {k: len(v) for k, v in pl.parts.items()}; H0 = pl.H.copy(); pl.H[:] = 0
        fr, lv, _, _ = vessel(pl, kind, glaze, s, at, main=False); pl.fillr, pl.level, pl.sq, pl.ay, pl.org = fr, lv, 0, 1, at; pl.wet = None
        if isinstance(fill, str): sauce(fill, bump=.012, scale=6)(pl)
        elif fill: fill(pl)
        pl.org = (0, 0); pl.wet = None; place(pl, items, at, fr * .8)
        for k, v in pl.parts.items():
            for p in v[n.get(k, 0):]: p[0][:, 2] += base
        pl.H = np.where(pl.H > 0, pl.H + base, H0); pl.fillr, pl.level, pl.sq, pl.ay, pl.wet = keep
    return f
def cake(r=.86, h=.34, crumb='sponge', top='caketop', cut=.55, glaze=None, dome=.05, drip=False):
    """A whole cake with a slice taken out."""
    def f(pl):
        z = pl.level; a0 = -math.pi / 2 - cut / 2 + .35; a1 = a0 + cut; prof = smooth_prof([(.0005, h + dome), (r * .5, h + dome * .85), (r * .9, h + dome * .2), (r * .985, h - .03), (r, h * .5), (r * .985, .0)], 8); p = lathe(prof, 150, top, a0=a1, a1=a0 + TAU); p = lump(p, .012, 5, 3); p[0][:, 2] += z; pl.add(p); n = len(prof)
        for a in (a1, a0): u = np.linspace(0, 1, 16); V = (np.array([[q * k * math.cos(a), q * k * math.sin(a), 0] for q, _ in prof for k in [1]])); Z = prof[:, 1]; G = np.stack([np.repeat(V[:, 0], 16), np.repeat(V[:, 1], 16), (Z[:, None] * u).ravel() + z], 1); pl.add(part(G, grid_faces(n, 16), t=np.maximum(np.tile(u ** 9, n), np.repeat((np.hypot(V[:, 0], V[:, 1]) / r) ** 14, 16)), mat=crumb))
        if glaze: g = np.array([(q, w + .012) for q, w in prof if w > h * .72]); m = lathe(g, 150, glaze, a0=a1 + .005, a1=a0 + TAU - .005); m[0][:, 2] += z; pl.add(m)
        c = _interp(pl, prof[prof[:, 1] > .02]); 
        def H(X, Y): a = (np.arctan2(Y, X) - a0) % TAU; return np.where(a > cut, np.where(np.hypot(X, Y) < r, c(X, Y) + z, 0), 0)
        pl.hset(H); pl.fillr = r * .86; pl.level = z + h; pl.cut = (a0, a1)
    return f
def tart(crust='crust', filling=None, r=.92, h=.16, fluted=True):
    def f(pl):
        z = pl.level; th = np.linspace(0, TAU, 220, endpoint=False); wob = 1 + (.018 * np.cos(th * 34) if fluted else .012 * np.cos(th * 9)); P = [(r * .93, .03, .2), (r, h * .95, .8), (r * 1.0, h * 1.12, 1), (r * .955, h * 1.12, .8), (r * .92, h * .8, .3), (r * .9, h * .7, .2)]; V = np.vstack([np.stack([q * wob * np.cos(th), q * wob * np.sin(th), np.full(220, w + z)], 1) for q, w, _ in P]); pl.add(part(V, grid_faces(len(P), 220, wrap_v=True), t=np.repeat([t for *_, t in P], 220), mat=crust))
        pl.hset(lambda X, Y: np.where((np.hypot(X, Y) < r) & (np.hypot(X, Y) > r * .93), z + h * 1.12, 0)); pl.fillr = r * .925; pl.level = z + h * .82; (filling(pl) if filling else None); pl.fillr = r * (.8 if filling else .925)
    return f
def flatbase(r=.95, mat='flat', h=.05, sx=1.0, rim=0):
    def f(pl):
        for p in _flat(pl.rng, r, mat, h, sx): V = p[0]; q = np.hypot(V[:, 0] / sx, V[:, 1]) / r; V[:, 2] += pl.level + rim * np.exp(-((q - .9) / .09) ** 2) + .004; pl.add(p); i, j = pl.cell(V[:, :2]); np.maximum.at(pl.H, (i, j), V[:, 2])
        pl.fillr = r * (.78 if rim else .82); pl.level += h
    return f
def slab_base(hx, hy, h, mat, amp=.03, at=(0, 0), rot=0, top=None, bev=.05, thin=True):
    """A block of something: a loaf, focaccia, a tray of brownies, a terrine."""
    def f(pl):
        p = lump(rbox(hx, hy, h / 2, bev, 26, mat), amp, 2, 5, 4); p = xf(p, rotz(rot), 1, (at[0], at[1], pl.level + h / 2)); p[3] = np.clip((p[0][:, 2] - pl.level) / h, 0, 1); pl.add(p); pl.hset(lambda X, Y: np.where((np.abs((X - at[0]) * math.cos(rot) + (Y - at[1]) * math.sin(rot)) < hx * .97) & (np.abs(-(X - at[0]) * math.sin(rot) + (Y - at[1]) * math.cos(rot)) < hy * .97), pl.level + h * .985, 0)); pl.fillr = hx * .88; pl.ay = hy / hx; pl.sq = 6; pl.level += h
    return f
def smear(c, r=.55, at=(0, 0)): return puddle(c, None, r, at=at, h=.035)
def dust(mat='sugar', n=900, r=None):
    def f(pl):
        for x, y in _rand(pl, n, r): pl.drop(ING[mat]['fn'](pl.rng), x, y, tilt=.6, follow=0, soft=50)
    return f
def _rand(pl, n, r=None):
    R = r or pl.fillr; a = pl.rng.uniform(0, TAU, n); k = R * np.sqrt(pl.rng.uniform(0, 1, n)); m = np.ones(n) if not pl.sq else (np.abs(np.cos(a)) ** pl.sq + np.abs(np.sin(a)) ** pl.sq) ** (-1 / pl.sq); return list(zip(k * m * np.cos(a), k * m * np.sin(a) * pl.ay))

# ------------------------------------------------------------------ the placing language
# pieces that take on the colour of the sauce and settle down into it: name -> how far they sink
WET = dict(chicken=.07, chicken_pale=.07, chicken_red=.07, chicken_glaze=.06, beef=.07, beef_glaze=.07, lamb=.07, pork=.06, monk=.06, fishchunk=.05, salmonchunk=.05, prawn=.02, potato=.05, potato_boil=.05, newpotato=.06, newpotato_boil=.06, paneer=.05, tofu=.05, tofu_fried=.03, chickpea=.03,
           whitebean=.035, butterbean=.045, kidney=.03, blackbean=.025, borlotti=.03, lentil=.012, lentil_dark=.012, meatball=.09, meatball_pale=.09, thigh=.11, thigh_glaze=.1, thigh_red=.1, thigh_pale=.11, drum=.1, drum_glaze=.09, drum_red=.09, drum_pale=.1, squash=.05, carrotchunk=.05, carrot=.012, aubergine=.03, aubwedge=.05, tomroast=.05, tomchunk=.03, mushroom=.02,
           mushbrown=.03, button=.05, ossobuco=.09, shank=.18, ribs=.1, cauliflower=.05, pepper_red=.03, pepper_green=.03, greenbean=.015, beanspear=.015, egg_set=.08, okra=.02, pea=.02, corn=.01, onion_gold=.012, onion_wedge=.05, wilted=.03, beet=.05, mince=.01, sausageslice=.02, chorizo=.012, macaroni=.02, ditalini=.02, kale=.03, courgette=.02, mussel=.03, celeriac=.03, dumpling=.03, ducklegs=.14, springlong=0)
DRY = {'egg_set', 'wilted', 'kale', 'mussel', 'springlong', 'pea', 'corn', 'greenbean', 'beanspear', 'prawn', 'tofu', 'butterbean', 'whitebean', 'ditalini', 'dumpling'}
SMALL = {'sesame', 'sesame_black', 'spice', 'pepper', 'salt', 'flake', 'crumb', 'herbbit', 'cumin', 'chives', 'pistachio', 'sugar', 'seeds', 'parmgrate', 'peanut', 'lentil', 'lentil_dark', 'corn', 'cheddar', 'mince', 'mince_pale', 'pom', 'pinenut'}
def place(pl, text, at=None, rad=None):
    """'name*count' then any of: @x,y centre · r radius · i inner radius · s scale · a angle · >length lay in a row · z sink · t tilt"""
    for tok in [t.strip() for t in text.split(';') if t.strip()]:
        p = tok.split(); nm, _, n = p[0].partition('*'); n = int(n or 1); it = ING[nm]; o = dict(s=1.0, z=it['sink'], t=it['tilt'], a=None, r=None, i=0.0); c = None; row = None
        for m in p[1:]:
            if m[0] == '@': c = tuple(float(v) for v in m[1:].split(','))
            elif m[0] == '>': row = float(m[1:])
            elif m == 'dry': pass
            else: o[m[0]] = float(m[1:])
        ctr = c or at or (0, 0); rng = pl.rng; ang = math.radians(o['a']) if o['a'] is not None else None; wet = getattr(pl, 'wet', None) if nm in WET and 'dry' not in p else None; fn0 = it['fn']
        if wet: k = .16 if nm in DRY else .42; it = {**it, 'fn': lambda rng, fn0=fn0, k=k: [q if q[4] in ('bone', 'yolk_set', 'yolk') else remat(q, sauced(q[4], wet, k)) for q in fn0(rng)]}; o['z'] = o['z'] or WET[nm] * o['s']
        kw = dict(tilt=o['t'], sink=o['z'], s=o['s'], follow=it['follow'], soft=it['soft'])
        if row is not None:
            d = ang or 0
            for k in range(n):
                u = (k / (n - 1) - .5) * row if n > 1 else 0; x = ctr[0] + u * math.cos(d) + rng.normal(0, .008); y = ctr[1] + u * math.sin(d) + rng.normal(0, .008)
                pl.drop(it['fn'](rng), x, y, rot=d + math.pi / 2 + rng.normal(0, .07), **{**kw, 'M': roty(0) @ rotx(.32), 'tilt': .03, 'follow': .3, 'soft': 97})
            continue
        R = o['r'] or rad or (pl.fillr if c is None else .3)
        if n == 1 and o['r'] is None: pts = [ctr]
        elif n <= 5 and it['r'] >= .24 and o['r'] is None: b = rng.uniform(0, TAU) if n > 2 else rng.uniform(-.5, .5); q = {2: .4, 3: .43, 4: .47, 5: .5}[n] * R / .86 * (.9 if o['s'] < 1.05 else 1); pts = [(ctr[0] + q * math.cos(b + k * TAU / n), ctr[1] + q * pl.ay * math.sin(b + k * TAU / n)) for k in range(n)]
        elif nm in SMALL or n > 60: save = pl.sq; pl.sq = 0 if (c or at) else save; pts = [(x + ctr[0], y + ctr[1]) for x, y in _rand(pl, n, R * .97)]; pl.sq = save
        else: e = max(.1, R - it['r'] * o['s'] * .85, it['r'] * o['s'] * (n ** .5 - 1) if nm.startswith('newpotato') else 0); save = pl.sq, pl.ay; pl.sq, pl.ay = (0, 1) if (c or at) else save; pts = [(x + ctr[0], y + ctr[1]) for x, y in pl.spots(n, e, min(o['i'], e * .9))]; pl.sq, pl.ay = save
        for k, (x, y) in enumerate(pts): pl.drop(it['fn'](rng), x, y, rot=(ang + (rng.normal(0, .12) if n > 1 else 0)) if ang is not None else None, **kw)

def props(text):
    """Bits left on the worktop round the plate."""
    def f(pl): keep = pl.sq, pl.ay; pl.sq, pl.ay = 0, 1; place(pl, text, None, 1.5); pl.sq, pl.ay = keep
    return f
def fork(at=(1.18, -.1), a=80, knife=False):
    def f(pl):
        h = tube([[-.75, 0, .03], [-.2, 0, .035], [.2, 0, .05], [.36, 0, .04]], [.045, .036, .025, .03], 12, 'steel', flat=.35); q = [h, xf(rbox(.13, .085, .012, .01, 8, 'steel'), None, 1, (.47, 0, .035))] + [xf(rbox(.15, .013, .012, .01, 5, 'steel'), None, 1, (.72, y, .04)) for y in (-.066, -.022, .022, .066)]
        for p in q: pl.add(xf(p, rotz(math.radians(a)), .92, (at[0], at[1], 0)))
    return f

def cook(id, spec, out, samples=40, w=880, h=1100):
    import time; t0 = time.time(); reset(); surf = spec[0]; pl = Plate(seed=sum(ord(c) * (i + 7) for i, c in enumerate(id))); pl.level = 0; opt = {}
    for s in spec[1:]:
        if isinstance(s, str): place(pl, s)
        elif isinstance(s, tuple): vessel(pl, *s)
        elif isinstance(s, dict): opt = s
        else: s(pl)
    t1 = time.time(); pl.build(); studio(SURF[surf], w, h, samples, **opt); t2 = time.time(); render(out); return round(t1 - t0, 1), round(t2 - t1, 1), round(time.time() - t2, 1)
