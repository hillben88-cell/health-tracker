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
