"""Dollop food renderer: pieces that only one or two dishes need."""
from scene import *
from foods import ING, ing, U, I, blob, chunk, slab, thigh, drum, floret, edge, slicebread, _quenelle, _flat, rnd

defmat('clayglaze', 'c9683c', rough=.3, coat=.4, var=0, spots=('9c4a26', 4, .4, .5)); defmat('steelpan', '6d7075', rough=.34, metal=.8, var=0, bump=(.1, 40))
defmat('focacc', [(0, 'f2d9a0'), (.6, 'e3b260'), (1, 'd59a42')], rough=.4, coat=.35, var=0, spots=('a8662a', 5, .4, .4), bump=(.7, 12)); defmat('crustflat', 'dba14e', rough=.5, var=0, spots=('a86a28', 5, .4, .4), bump=(.4, 16))
defmat('tortcut', [(0, 'f6dc8c'), (.8, 'f0cb62'), (1, 'cf8f30')], rough=.5, var=0, spots=('efe0b0', 7, .4, .2), bump=(.6, 14)); defmat('cheesecut', [(0, 'f8ebc4'), (.7, 'f5e0a8'), (1, '6a3414')], rough=.45, var=0, sss=.1, bump=(.2, 24)); defmat('torte', [(0, '3c1c0e'), (1, '2a120a')], rough=.55, var=0, bump=(.8, 26))
defmat('burntlite', 'ecc06a', rough=.42, coat=.2, var=0, spots=('9c5a1c', 4, .45, .5), bump=(.4, 18)); defmat('crab', [(0, 'fdf6ec'), (1, 'f0a07a')], rough=.4, coat=.3, sss=.2, var=.08); defmat('anchovy', '8a5236', rough=.24, coat=.6, var=.12)
defmat('reblo', [(0, 'f9e7b4'), (.8, 'f3cf80'), (1, 'd98a3e')], rough=.3, coat=.4, sss=.15, var=.04, spots=('c97a2c', 6, .3, .3)); defmat('cevi', 'fbf6ee', rough=.22, coat=.6, sss=.35, var=.05); defmat('drylime', '4a3a20', rough=.5, coat=.2, var=.1, bump=(1, 18)); defmat('coron', 'f2bd48', rough=.3, coat=.5, var=.08, bump=(.3, 18))
defmat('jerk', '5c2a14', rough=.34, coat=.5, var=.14, spots=('24100a', 6, .48, .3), bump=(.6, 26)); defmat('pulp', 'c4532a', rough=.34, coat=.4, var=.22); defmat('pulpdark', '6a2a14', rough=.3, coat=.5, var=.26); defmat('pulpred', 'b83c12', rough=.3, coat=.5, var=.22); defmat('mashp', 'f3e3b4', rough=.4, coat=.2, sss=.15, var=0)
defmat('salmonroll', [(0, 'f9b48e'), (.5, 'ef6c3c'), (1, 'f58a5a')], rough=.22, coat=.6, sss=.2, var=.07); defmat('pestoblob', '4c7a1c', rough=.3, coat=.5, var=.05, spots=('86ac44', 14, .4, .2), bump=(.6, 30)); defmat('rouille', 'dd7a28', rough=.34, coat=.4, var=.04); defmat('bark', [(0, 'a8583c'), (.7, '7c3420'), (.9, '2c140c'), (1, '1a0c08')], rough=.3, coat=.5, var=.1, bump=(.4, 40))

ing('yolkball', r=.16, tilt=0)(lambda rng: [ball(.15, 12, 'yolk', 1, 1, .66)]); ing('crabflake', r=.07, tilt=.5)(lambda rng: [with_t(lump(ball(.055, 6, 'crab', U(rng, 1.4, 2.2), .8, .6), .3, 1.6, I(rng)), lambda V: V[:, 1] * 14)]); ing('anchovy', r=.12, tilt=.2)(lambda rng: [lump(rbox(.17, .03, .014, .013, 9, 'anchovy'), .1, 1.6, I(rng))])
ing('anchovygrid', r=.9, tilt=0, follow=0)(lambda rng: [tube(np.stack([np.linspace(-1, 1, 14) * L * math.cos(a) + ox, np.linspace(-1, 1, 14) * L * math.sin(a) * 1, .012 * np.sin(np.linspace(0, 30, 14))], 1), .017, 6, 'anchovy', flat=.6) for a, sg in ((.62, 1), (-.62, -1)) for ox, L in ((-.62, .4), (-.31, .72), (0, .86), (.31, .72), (.62, .4))])
ing('aubcube', r=.12, tilt=.3)(lambda rng: [with_t(lump(rbox(.12, .1, .08, .035, 8, 'aub'), .1, 1.6, I(rng)), lambda V: np.where(V[:, 1] > .062, .95, .25))]); ing('shallotw', r=.1, tilt=.2)(lambda rng: [lump(ball(.095, 10, 'onion_wedge' if 'onion_wedge' in MATS else 'onion_gold', 1.3, .85, .85), .06, 1.4, I(rng))])
ing('reblomelt', r=.24, tilt=.03)(blob('reblo', .24, 1.3, 1, .22, .3, 1.5, 15)); ing('brie', r=.25, tilt=.06)(lambda rng: [with_t(lump(rbox(.12, .4, .04, .03, 12, 'reblo'), .14, 1.6, I(rng)), lambda V: np.abs(V[:, 0]) / .13)]); ing('mashq', r=.24, tilt=.02)(lambda rng: [remat(xf(p, None, 1.1), 'mashp') for p in [_quenelle(rng, 'yog')]]); ing('pistou', r=.2, tilt=.02)(blob('pestoblob', .17, 1.2, 1, .45, .3, 1.8, 13))
ing('rouilletoast', r=.22, tilt=.12)(lambda rng: slicebread('toast', .21, .14, .035)(rng) + [xf(lump(ball(.1, 9, 'rouille', 1.3, .85, .4), .2, 1.6, I(rng)), None, 1, (0, 0, .045))]); ing('arancinocut', r=.2, tilt=.05)(lambda rng: [_h(lump(ball(.2, 16, 'fried'), .06, 4, I(rng))), lathe(np.stack([np.linspace(.192, .08, 5), np.full(5, .003)], 1), 40, 'rice_yellow'), xf(ball(.09, 9, 'mozz', 1, 1, .4), None, 1, (0, 0, .002))])
def _h(p): p[0][:, 2] = np.minimum(p[0][:, 2], 0); return p
ing('saltim', r=.42, tilt=.03)(lambda rng: [lump(rbox(.42, .27, .06, .05, 16, 'chicken_pale'), .1, 1.4, I(rng))] + [xf(leaf(.62, .3, .2, -.1, 14, 9, 'ham', .5, .03, I(rng)), rotz(1.57 + a), 1, (x, -.31, .062)) for x, a in ((-.15, .1), (.17, -.1))] + [xf(leaf(.24, .1, .1, -.1, 10, 7, 'leaf_sage', .7), rotz(a), 1, (x, -.1, .082)) for x, a in ((-.16, 1.2), (.14, 1.7))])
ing('cevfish', r=.1, tilt=.3)(chunk('cevi', .1, .1, .65, .3, 7)); ing('fetaslab', r=.4, tilt=0)(lambda rng: [lump(rbox(.4, .28, .085, .03, 18, 'feta'), .04, 2, I(rng), 4)]); ing('drylime', r=.11, tilt=.1)(lambda rng: [ball(.105, 9, 'drylime')]); ing('coronchick', r=.12, tilt=.3)(blob('coron', .12, 1.3, .92, .7, .3, 1.7, 11))
ing('charslice', r=.2, tilt=.1)(slab(.27, .13, .04, 'bark', lambda P: edge(P) ** 4, .03)); ing('curedslice', r=.24, tilt=.3)(lambda rng: [leaf(U(rng, .4, .52), U(rng, .24, .3), U(rng, -1.5, 1.2), .15, 14, 9, 'salmonroll', .45, .05, I(rng))]); ing('shrimp', r=.13, tilt=.3)(ING['prawn']['fn']); ing('charstem', r=.3, tilt=.1)(lambda rng: [remat(p, 'pepper_green') if p[4] == 'brocc_stem' else p for p in ING['tenderstem']['fn'](rng)])
ing('drum_jerk', r=.3, tilt=.06)(drum('jerk')); ing('thigh_jerk', r=.3, tilt=.06)(thigh('jerk')); ing('scotchbonnet', r=.12, tilt=.1)(lambda rng: [lump(ball(.12, 12, 'pepper_yellow', 1, 1, .72), .3, 1.6, I(rng)), tube([[0, 0, .07], [.01, 0, .12], [.04, .01, .17]], .014, 7, 'herb')]); ing('pastryleaf', r=.16, tilt=.05)(lambda rng: [xf(leaf(.3, .15, .25, .12, 14, 9, 'filo', .7), None, 1, (0, 0, .02))])
ing('flan', r=.5, tilt=0, follow=0)(lambda rng: [lathe(smooth_prof([(.0005, .36), (.36, .36), (.42, .34), (.46, .2), (.5, .0)], 8), 90, 'custard'), lathe(smooth_prof([(.0005, .375), (.36, .374), (.425, .35), (.445, .27), (.448, .25)], 8), 90, 'caramel_dark')]); ing('panna', r=.45, tilt=0, follow=0)(lambda rng: [lathe(smooth_prof([(.0005, .4), (.3, .4), (.36, .37), (.4, .2), (.44, .0)], 8), 90, 'cream')] + [xf(ball(.007, 2, 'peppercorn'), None, 1, (q * math.cos(a), q * math.sin(a), .4)) for q, a in zip(np.sqrt(rng.uniform(0, .1, 46)), rng.uniform(0, 6.3, 46))])
ing('sconesplit', r=.3, tilt=.03)(lambda rng: [lump(rnd(rbox(.26, .26, .09, .05, 15, 'york')), .06, 1.6, I(rng)), xf(lump(ball(.2, 14, 'jam', 1.05, 1.05, .2), .16, 1.6, I(rng)), None, 1, (0, 0, .1)), xf(lump(ball(.15, 13, 'butter' if False else 'cream', 1.1, .95, .55), .18, 1.6, I(rng)), None, 1, (.02, .02, .17))]); ing('coffeebean', r=.05, tilt=.2)(lambda rng: [ball(.045, 7, 'choc_gloss', 1.4, .95, .6), tube([[-.055, 0, .022], [0, .006, .029], [.055, 0, .022]], .005, 5, 'cocoa')])
def _strand(m): return lambda rng: [lump(tube(np.stack([np.linspace(-.11, .11, 9) * U(rng, .6, 1.2), .03 * np.sin(np.linspace(0, 3, 9) + U(rng, 0, 6)), .012 * np.cos(np.linspace(0, 4, 9))], 1), .026 * U(rng, .6, 1.2), 7, m), .2, 2, I(rng))]
ing('pulled', r=.08, tilt=.4)(_strand('pulp')); ing('pulledred', r=.08, tilt=.4)(_strand('pulpred')); ing('pulleddark', r=.08, tilt=.4)(_strand('pulpdark'))

def taco(filling, top, crisp=False):
    """Four tortillas on a board, each with its filling."""
    def f(pl):
        for x, y in ((-.56, .3), (.36, .4), (-.28, -.4), (.66, -.3)):
            for p in _flat(pl.rng, .43, 'tortilla', .04 if crisp else .025): p[0][:, 2] += .012 * np.hypot(p[0][:, 0], p[0][:, 1]) / .43 + .004; pl.drop([p], x, y, tilt=.02, follow=.4, soft=99)
            place(pl, filling, (x, y), .27); place(pl, top, (x, y), .25)
    return [f]
def sauce_top(c1, c2, hx, hy, round=False):
    def f(pl):
        n = f'st_{c1}'; defmat(n, [(0, c1), (1, c2)], rough=.4, coat=.3, var=0, bump=(.6, 22)); _surface(pl, hx, pl.level + .008, lambda x, y: .014 * fbm(np.stack([x, y, 0 * x], 1), 6, 3, 3), n, 0 if round else 7, hy / hx, tfn=lambda d: .5 + d * 40, amp=0); pl.fillr = hx * .95; pl.ay = hy / hx; pl.sq = 0 if round else 7
    return f
from scene import _surface
def galette(): return flatbase(.97, 'pastry', .05, 1.0, .14)
def khacha():
    def f(pl):
        flatbase(.66, 'pastry', .08, 1.6, .22)(pl); pl.fillr = .8; pl.ay = .58; pl.sq = 0; bake('f8e6a8', 'e6ab48', 'b06a20', bump=.025, up=.04)(pl); pl.fillr = .6
    return f
def pav():
    def f(pl):
        p = lump(lathe(smooth_prof([(.0005, .3), (.55, .3), (.78, .27), (.9, .12), (.9, 0)], 9), 150, 'meringue'), .09, 5, 3, 4); p[0][:, 2] += pl.level; pl.add(p); pl.hset(lambda X, Y: np.where(np.hypot(X, Y) < .84, pl.level + .27, 0)); pl.fillr = .62; pl.level += .27; dip('fdf8ee', 'ffffff', h=.1, turns=1.6)(pl)
    return f
def capsauce(c): return puddle(c, None, .34, at=(-.03, .04), h=.022)
def tira():
    def f(pl): _surface(pl, pl.fillr, pl.level + .05, lambda x, y: .022 * np.abs(np.sin(x * 9)) + .02 * fbm(np.stack([x, y, 0 * x], 1), 5, 4, 3), 'cocoa', pl.sq, pl.ay)
    return f
def saltbed():
    def f(pl): defmat('saltbed', [(0, 'e9e4d8'), (1, 'ffffff')], rough=.6, sss=.15, var=0, bump=(1.2, 40)); _surface(pl, pl.fillr, pl.level + .01, lambda x, y: .07 * fbm(np.stack([x, y, 0 * x], 1), 5, 5, 3) - .02, 'saltbed', pl.sq, pl.ay, tfn=lambda d: .5 + d * 9)
    return f

# ---- pieces for the second batch of recipes
defmat('loafslice', [(0, 'fbf1da'), (.5, 'f4e2b8'), (.8, 'c98a3e'), (1, 'a05f20')], rough=.6, var=.0, spots=None, bump=(.5, 34)); defmat('loafcrust', [(0, 'e8bd74'), (.5, 'c98436'), (1, '9a5a1e')], rough=.45, coat=.15, var=.06, spots=('e9c98e', 9, .16, .5), bump=(.4, 20))
defmat('fluffy', [(0, 'f3d79c'), (.45, 'dfa552'), (1, 'c07c30')], rough=.5, coat=.1, var=.05, spots=('b06e28', 7, .35, .4), bump=(.3, 26)); defmat('buffalo', 'd2521a', rough=.26, coat=.6, var=.2, spots=('8a2c0c', 7, .35, .3), bump=(.6, 26)); defmat('cornchar', '5a3310', rough=.4, coat=.3, var=.2)
defmat('goatrind', [(0, 'fffaf0'), (.5, 'f7e6bc'), (1, 'c98638')], rough=.4, coat=.3, sss=.2, var=.04, spots=('b8702a', 7, .3, .35), bump=(.4, 22)); defmat('raviolo', [(0, 'f8e6a6'), (1, 'f1d27e')], rough=.34, coat=.4, sss=.2, var=.02); defmat('crispbeef', '7a2a10', rough=.2, coat=.8, var=.24, spots=('3a1206', 8, .4, .3), bump=(.7, 28))
defmat('enchil', [(0, 'e08a3a'), (.5, 'c4521c'), (1, '9c3410')], rough=.26, coat=.7, var=.06, spots=('e6a650', 4, .3, .4)); defmat('quorn', 'f0dcb4', rough=.5, coat=.1, sss=.1, var=.08, spots=('c99a54', 5, .35, .4), bump=(.7, 24))
def _cob(rng):
    out = [tube([[-.4, 0, 0], [-.2, 0, 0], [.2, 0, 0], [.44, 0, 0]], [.09, .115, .11, .05], 18, 'corn')]
    for i in range(17):
        x = -.4 + i * .049; r = .118 * (1 - .45 * max(0, (i - 11) / 6) ** 2); char = U(rng, 0, 1) < .16
        for j in range(13): a = j * TAU / 13; out.append(xf(rbox(.024, .026, .02, .014, 3, 'cornchar' if (char and U(rng, 0, 1) < .7) or U(rng, 0, 1) < .07 else 'corn'), rotx(a - math.pi / 2), 1, (x, r * math.cos(a), r * math.sin(a))))
    return out
ing('corncob', r=.42, tilt=.03)(_cob)
ing('goatround', r=.24, tilt=.06)(lambda rng: [with_t(lump(lathe(smooth_prof([(.0005, .1), (.15, .1), (.2, .085), (.225, .03), (.22, -.05), (.0005, -.06)], 6), 60, 'goatrind'), .05, 1.8, I(rng)), lambda V: np.where(V[:, 2] > .05, .95 - np.hypot(V[:, 0], V[:, 1]) * 2.2, .1))])
ing('loaf', r=.6, tilt=0)(lambda rng: [with_t(lump(rbox(.56, .31, .26, .15, 28, 'loafcrust'), .05, 1.6, I(rng)), lambda V: .5 + V[:, 2] * 2)] + [xf(lump(rbox(.4, .022, .02, .015, 12, 'bread_in'), .1, 3, I(rng)), rotz(.05), 1, (0, 0, .262))]); ing('breadslice', r=.36, tilt=.05)(lambda rng: [lump((lambda p: [np.stack([p[0][:, 0] * (1 + .1 * np.clip(p[0][:, 1] / .27, 0, 1)), p[0][:, 1], p[0][:, 2]], 1), p[1], p[2], np.clip(edge(p[0] / [.33, .27, 1]) ** 7, 0, 1), p[4]])(rbox(.33, .27, .05, .04, 26, 'loafslice')), .012, 3, I(rng))])
ing('fluffypancake', r=.4, tilt=.02)(lambda rng: [with_t(lump(rnd(rbox(.36, .36, .055, .05, 26, 'fluffy')), .04, 2, I(rng)), lambda V: np.where(V[:, 2] > .02, .55 + .3 * fbm(V * [4, 4, 0], 1.4, 2, 3), .05))])
ing('buffcauli', r=.15, tilt=.2)(floret('buffalo', 'buffalo', .08, .06, 13)); ing('penne', r=.12, tilt=.5)(lambda rng: [_tube(rng)]); ing('quornbit', r=.13, tilt=.2)(chunk('quorn', .12, .2, .72, .45, 9)); ing('beefcrisp', r=.13, tilt=.4)(lambda rng: [lump(tube(np.stack([np.linspace(-.17, .17, 10) * U(rng, .7, 1.2), .05 * np.sin(np.linspace(0, 3.4, 10) + U(rng, 0, 6)), .02 * np.cos(np.linspace(0, 4, 10))], 1), .04 * U(rng, .7, 1.2), 9, 'crispbeef'), .3, 2, I(rng))])
from foods import _tubepasta
def _tube(rng): return _tubepasta(rng, 'pasta', .13, .045)
ing('enchilada', r=.45, tilt=.01)(lambda rng: [with_t(lump(tube(np.stack([np.linspace(-.4, .4, 24), 0 * np.linspace(0, 1, 24), 0 * np.linspace(0, 1, 24)], 1), .135, 26, 'enchil', flat=.8, cap=False), .06, 1.6, I(rng)), lambda V: .3 + .4 * np.sin(V[:, 1] * 9))])
ing('raviolo', r=.36, tilt=.02)(lambda rng: [lump(lathe(smooth_prof([(.0005, .125), (.1, .12), (.18, .08), (.235, .03), (.3, .018), (.335, .012), (.33, 0)], 7), 80, 'raviolo'), .04, 2, I(rng))] + [xf(ball(.018, 4, 'raviolo', 1, .5, .4), rotz(a), 1, (.285 * math.cos(a), .285 * math.sin(a), .02)) for a in np.linspace(0, TAU, 34, endpoint=False)])
ing('bunbase', r=.36, tilt=.0)(lambda rng: [lump(rnd(rbox(.37, .37, .06, .04, 20, 'bun')), .03, 1.6, I(rng))]); ing('crustyroll', r=.4, tilt=.05)(lambda rng: [with_t(lump(ball(.3, 20, 'loafcrust', 1.35, .95, .58), .05, 1.5, I(rng)), lambda V: .35 + V[:, 2] * 1.8)]); ing('rollbase', r=.4, tilt=0)(lambda rng: [lump(rbox(.4, .28, .05, .045, 18, 'loafcrust'), .04, 1.6, I(rng))])
ing('bunlid', r=.4, tilt=.0)(lambda rng: [with_t(lump(ball(.37, 24, 'bun', 1, 1, .56), .03, 1.4, I(rng)), lambda V: 0 * V[:, 2])] + [xf(ball(.016, 3, 'sesame', 1.6, 1, .6), rotz(U(rng, 0, 6)), 1, (.24 * q * math.cos(a), .24 * q * math.sin(a), .37 * .56 * math.sqrt(1 - (.65 * q) ** 2) + .004)) for q, a in zip(np.sqrt(rng.uniform(0, 1, 34)), rng.uniform(0, 6.3, 34))])
defmat('pennegreen', 'c3cc74', rough=.24, coat=.7, var=.08, spots=('5c8a24', 9, .4, .3)); ing('pennegreen', r=.12, tilt=.5)(lambda rng: [_tubepasta(rng, 'pennegreen', .13, .045)])
defmat('goldchick', [(0, 'fbe8cc'), (.6, 'f3d3a0'), (1, 'b5651e')], rough=.34, coat=.4, sss=.1, var=.04); ing('chickengold', r=.18, tilt=.12)(slab(.24, .11, .04, 'goldchick', lambda P: edge(P) ** 5, .03))
defmat('charcab', [(0, 'a85a8a'), (.5, '6e2458'), (1, '2a0f1e')], rough=.34, coat=.4, var=.1); ing('charcab', r=.2, tilt=.12)(lambda rng: [with_t(xf(lump(leaf(.46, .3, .1 + .1 * i, .2, 14, 9, 'charcab', .6, .05, I(rng)), .1, 2, I(rng)), rotz(.12 * i), 1, (-.2, 0, .03 * i)), lambda V: np.abs(V[:, 1]) * 5 + V[:, 0]) for i in range(4)])

# A Yorkshire pudding: a deep pale well, a ragged crown browned at the top, and a narrow foot from the tin.
defmat('yorkie', [(0, 'fbdf98'), (.4, 'f2be5e'), (.72, 'da9a42'), (1, 'a56420')], rough=.5, coat=.18, var=.14, spots=('c27a2c', 5, .3, .6), bump=(.9, 16))
def yorkie(rng):
    k = I(rng); P = smooth_prof([(.0005, .1), (.09, .1), (.16, .15), (.2, .27), (.235, .39), (.3, .46), (.375, .42), (.37, .3), (.29, .19), (.235, .08), (.215, .01), (.0005, 0)], 7)
    p = lathe(P, 132, 'yorkie'); V = p[0]; a = np.arctan2(V[:, 1], V[:, 0]); ring = np.c_[np.cos(a), np.sin(a), a * 0]
    up = np.clip(V[:, 2] / .45, 0, 1); crown = fbm(ring + k, 1.3, 2, k); flare = fbm(ring + k * 2, 1.1, 2, k + 1)
    V = V * np.c_[1 + flare * .5 * up, 1 + flare * .5 * up, 1 + crown * .8 * up]
    inner = np.tile(np.arange(len(P)) < 30, 132); brown = np.where(inner, .05 + .95 * up ** 2.2, .34 + .6 * up ** 1.5) + fbm(V * 5, 1.5, 3, k) * .35
    return [lump(lump([V, p[1], p[2], np.clip(brown, 0, 1), p[4]], .15, 2.6, k), .03, 7, k + 5)]
ing('yorkie', r=.33, tilt=.1)(yorkie)
def batter(rise=.3):
    """Toad in the hole: soft and pale in the middle, climbing up the tin and browning at the edge."""
    def f(pl):
        sq, ay, R = pl.sq, pl.ay, pl.fillr * 1.03; s = int(pl.rng.integers(0, 99))
        def g(x, y):
            k = (np.hypot(x, y / ay) if not sq else (np.abs(x) ** sq + np.abs(y / ay) ** sq) ** (1 / sq)) / R; a = np.arctan2(y / ay, x)
            n = fbm(np.stack([x, y, 0 * x + s], 1), 2.6, 4, s); crown = fbm(np.stack([np.cos(a) * 1.6, np.sin(a), 0 * a + s], 1), 2.2, 3, s)
            e = np.clip((k - .68) / .25, 0, 1); e = e * e * (3 - 2 * e); return (.05 + .13 * n + e * rise * (1 + crown)) * (1 - .45 * np.clip((k - .95) / .05, 0, 1) ** 2)
        _surface(pl, R, pl.level, g, 'yorkie', sq, ay, rings=170, seg=460, amp=0, tfn=lambda d: .1 + np.clip(d / rise, 0, 2) ** 1.3 * .72)
    return f

# Curried meatballs: a craggy crust, gold where the yoghurt and spice have toasted and dark where it's caught, and a spoonful of the dressing.
defmat('curryball', [(0, 'c98a3c'), (.45, 'a8602a'), (.8, '7a3d1b'), (1, '4a2210')], rough=.5, coat=.22, var=.16, spots=('3f1d0e', 6, .42, .35), bump=(.9, 20))
def _curryball(rng): k = I(rng); p = lump(ball(.145, 18, 'curryball', 1.04, 1, .93), .22, 2.6, k); V = p[0]; return [lump([V, p[1], p[2], np.clip(.42 + fbm(V * 9, 1.4, 3, k) * .9, 0, 1), p[4]], .06, 9, k + 3)]
ing('curryball', r=.15, tilt=.2)(_curryball)
defmat('curryyog', 'efb93f', rough=.3, coat=.4, sss=.15, var=.03)
ing('curryyog', r=.16, tilt=.1)(lambda rng: [lump(ball(.16, 18, 'curryyog', 1.3, 1.05, .36), .2, 1.5, I(rng), 3)])
