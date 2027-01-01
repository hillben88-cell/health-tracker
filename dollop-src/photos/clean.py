"""One tidy see-through PNG per dish. Outlines are found on the 2400px photo and applied to a sharper copy if there is one.
free/all/group = the automatic shape: biggest piece, every piece, or pieces regrouped in columns     ovals/line = drawn by hand     beside = snap, and something next to it
round  = smooth rim from the automatic cut-out
snap   = follow the plate's edge near a rough oval (cx, cy, rx, ry, tilt as fractions of width; wav = how wavy)"""
import json, sys, os, numpy as np, cv2
from scipy import ndimage as nd
from scipy.interpolate import splprep, splev
from concurrent.futures import ThreadPoolExecutor
from masks import fill, round_outline, P
PICK = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pexels.json')))
PICK.update(json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'covers.json'))))  # only for headings, not a recipe's own photo
HOW = {
    'pad-krapow': ('snap', .515, .37, .515, .345, -8, 3), 'banana-oat-pancakes': ('free',), 'moussaka': ('free',),
    'carbonara': ('round', 3), 'pizza-margherita': ('free',), 'moules': ('free',), 'tom-yum': ('free',), 'basque-cheesecake': ('free',),
    'saag-paneer': ('round', 3), 'tarka-dal': ('free',), 'mapo-tofu': ('free',), 'tiramisu': ('round', 4), 'creme-caramel': ('in', .5, .195, .5, .195, 0, 2), 'roast-tomato-soup': ('snap', .52, .775, .378, .386, 0, 30),
    'carrot-coriander-soup': ('round', 3), 'samosas': ('free',), 'rogan-josh': ('round', 3), 'baklava': ('round', 3), 'pho-bo': ('free',), 'paneer-makhani': ('round', 3),
    'shoyu-ramen': ('round', 3), 'bulgogi': ('round', 4), 'lasagne': ('free',),
    # rough ovals read off the photos: middle x, middle y, half width, half height (all / photo width), tilt, waviness
    'bolognese': ('snap', .43, .365, .435, .24, 3, 3),
    'gazpacho': ('snap', .49, .75, .415, .41, 0, 3), 'biryani': ('snap', .485, .275, .305, .265, 0, 3),
    'korean-fried-chicken': ('snap', .388, .365, .222, .222, 0, 3), 'spaghetti-meatballs': ('snap', .485, .40, .39, .235, 0, 3), 'borscht': ('snap', .345, .30, .255, .215, 0, 4),
    'garlic-naan': ('snap', .497, .365, .31, .31, 0, 14, 4.5), 
    'thali': ('snap', .498, .478, .487, .48, 0, 3),
    'fish-and-chips': ('line', None, [(.076, .205), (.12, .195), (.2, .155), (.26, .128), (.32, .105), (.4, .082), (.5, .073), (.6, .073), (.69, .074), (.76, .1), (.805, .133), (.82, .158), (.77, .178), (.73, .2), (.7, .24), (.76, .242), (.835, .232), (.85, .25), (.8, .272), (.765, .29), (.8, .3), (.83, .285), (.88, .267), (.902, .275), (.87, .32), (.845, .355), (.9, .385), (.918, .4), (.908, .425), (.873, .42), (.84, .455), (.855, .5), (.85, .56), (.82, .615), (.78, .645), (.72, .657), (.66, .645), (.635, .63), (.6, .69), (.55, .735), (.47, .747), (.4, .735), (.362, .69), (.38, .64), (.32, .647), (.25, .625), (.2, .565), (.187, .5), (.175, .478), (.19, .45), (.155, .435), (.13, .425), (.125, .405), (.085, .4), (.1, .375), (.135, .345), (.1, .32), (.075, .27)]),
    'pastel-de-nata': ('snap', .45, .57, .335, .34, 0, 14), 'tagine': ('snap', .487, 1.145, .425, .35, 0, 3), 'jerk-chicken': ('free',), 'adana': ('ovals', (.49, .36, .383, .247)), 'persian': ('ovals', (.5, .8, .42, .42)), 'crisp-skin': ('snap', .5, .845, .475, .41, 0, 3),
    'creamy-tomato-soup': ('free',), 'everyday-bolognese': ('snap', .497, .495, .476, .471, 0, 30), 'turkish-eggs': ('beside', (.472, .831, .377, .376, 0, 3), [(0.112, 0.057), (0.127, 0.025), (0.191, 0.033), (0.318, 0.015), (0.381, 0.041), (0.445, 0.018), (0.559, 0.033), (0.673, 0.108), (0.762, 0.140), (0.849, 0.229), (0.892, 0.311), (0.879, 0.438), (0.841, 0.515), (0.778, 0.546), (0.750, 0.541), (0.729, 0.534), (0.712, 0.530), (0.704, 0.549), (0.635, 0.572), (0.508, 0.508), (0.488, 0.473), (0.488, 0.445), (0.473, 0.438), (0.318, 0.447), (0.165, 0.452), (0.121, 0.438), (0.117, 0.254), (0.117, 0.127)]), 'overnight-oats': ('snap', .488, .5145, .391, .387, 0, 3), 'huel-black-shake': ('free', 'glass'), 'curried-lamb-meatballs': ('snap', .512, 1.1665, .447, .457, 0, 3), 'fresh-egg-pasta-dough': ('free',), 'tagliatelle-al-limone': ('snap', .5, .352, .28, .28, 0, 3), 'gluten-free-cheese-scones': ('snap', .405, .939, .372, .373, 0, 3),
    'schnitzel': ('free',), 'mac-and-cheese': ('round', 3), 'soupe-a-loignon': ('snap', .49, .565, .295, .285, 0, 4), 'ratatouille': ('snap', .39, .42, .385, .39, 0, 3), 'madeleines': ('free',),
    'gambas-al-ajillo': ('free',), 'beef-shin-stout': ('free',), 'bistecca-rocket': ('free',), 'pots-de-creme': ('free',), 'thai-beef-salad': ('free',),
    'aloo-gobi': ('round', 3), 'poached-pears': ('round', 3), 'squash-sage-soup': ('round', 4), 'yakitori': ('snap', .52, .91, .53, .465, 0, 3), 'tarte-tatin': ('snap', .535, .455, .38, .325, 0, 3),
    'curried-lentil-soup': ('snap', .538, .30, .43, .235, 0, 3), 'parmigiana': ('snap', .5, .434, .41, .395, 0, 3), 'kimchi-jjigae': ('ovals', (.535, .775, .53, .595)),
    'orange-almond-cake': ('ovals', (.53, .715, .405, .375)), 'bibimbap': ('ovals', (.5, .347, .343, .343)), 'mango-sticky-rice': ('ovals', (.54, .42, .35, .238), (.525, .285, .312, .21)),
    'flourless-choc-cookies': ('group', 2, (0, 1, 3, 4)), 'dosa-sambar': ('all', [(.5, .66), (.5, .59), (.62, .485), (.665, .445), (.672, .4), (.7, .362), (.735, .36), (.77, .425), (.8, .435), (.9, .45), (.9, .53)]),
    'ooni-pizza-dough': ('apiece', 2, (.225, .150, .139, .131), (.638, .155, .134, .125), (.228, .440, .139, .139), (.638, .440, .139, .139)), 'neapolitan-margherita': ('free',), 'marinara-capers': ('free',), 'pepperoni-hot-honey': ('free',), 'mushroom-ricotta-pizza': ('free',), 'prosciutto-rocket-pizza': ('line', False, [(-.05, .3), (-.06, .75), (.05, .86), (.1, .96), (.165, 1.065), (.25, 1.16), (.33, 1.215), (.465, 1.272), (.615, 1.288), (.765, 1.258), (.885, 1.197), (.98, 1.115), (1.1, 1.0), (1.1, .65), (1.1, .3), (.5, .28)]), 'pear-gorgonzola-pizza': ('free',),
    # drawn round by hand, corners softened; True also keeps whatever the automatic cut-out found just outside the line
    'crema-catalana': ('line', True, [(.11, .24), (.14, .16), (.22, .1), (.35, .065), (.5, .052), (.65, .065), (.78, .1), (.87, .16), (.905, .24), (.905, .32), (.885, .45), (.88, .58), (.85, .68), (.78, .745), (.65, .79), (.5, .805), (.37, .79), (.24, .75), (.17, .69), (.14, .58), (.13, .45), (.115, .32)]),
    'khachapuri': ('line', False, [(.36, .21), (.41, .2), (.46, .235), (.5, .31), (.55, .365), (.64, .39), (.73, .42), (.82, .48), (.875, .56), (.875, .66), (.845, .72), (.805, .79), (.795, .9), (.79, 1.0), (.765, 1.07), (.72, 1.09), (.65, 1.055), (.57, .99), (.48, .93), (.4, .88), (.3, .81), (.21, .72), (.175, .63), (.165, .53), (.195, .46), (.28, .41), (.305, .35), (.32, .27)]),
    'salmon-dill-potato-traybake': ('line', None, [(1.1, .30), (.85, .30), (.6, .325), (.4, .36), (.22, .41), (.12, .46), (.075, .53), (.07, .62), (.085, .75), (.11, .9), (.14, 1.05), (.17, 1.16), (.22, 1.25), (.3, 1.31), (.45, 1.345), (.6, 1.35), (.8, 1.33), (1.1, 1.3)]),
    'jollof-rice': ('line', False, [(.02, .36), (.1, .35), (.17, .33), (.24, .275), (.33, .262), (.4, .255), (.55, .25), (.7, .25), (.78, .255), (.81, .32), (.88, .36), (.93, .36), (1.02, .4), (1.02, .5), (.92, .53), (.87, .59), (.82, .64), (.74, .663), (.5, .666), (.26, .663), (.18, .64), (.13, .59), (.1, .5), (.02, .47)], [(.06, .396), (.11, .399), (.104, .45), (.045, .448)], [(.931, .424), (.983, .418), (.994, .473), (.937, .476)]),
    'chickn-mushroom-leek-risotto': ('snap', .513, .363, .408, .291, 0, 48), 'veggie-chilli': ('snap', .48, .645, .395, .405, 0, 3), 'momos': ('snap', .5, .303, .285, .243, 0, 3), 'pesto-pasta': ('in', .452, .342, .452, .307, 0, 3), 'hummus-proper': ('snap', .455, .243, .158, .123, 0, 5), 'chocolate-brownies': ('free',),
}


def free(a, every=False):
    m = a > 110; m = nd.binary_opening(m, iterations=6); lab, n = nd.label(m); z = nd.sum(m, lab, range(1, n + 1)); m = np.isin(lab, 1 + np.where(z > z.max() * .04)[0]) if every else lab == 1 + np.argmax(z)
    m = nd.binary_fill_holes(nd.binary_closing(np.pad(m, 40), iterations=22))[40:-40, 40:-40]
    m = cv2.erode(m.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=2) * 255.
    s = cv2.GaussianBlur(m, (0, 0), 5); return np.clip((s - 127) * 1.1 + 127, 0, 255).astype(np.uint8)


def snap(im, cx, cy, rx, ry, tilt, wav, sq=2):
    """Walk round the plate choosing the strongest nearby edge, with no sudden jumps, then smooth it."""
    W = im.shape[1]; N = 720; t = np.linspace(0, 2 * np.pi, N, endpoint=False); c, s = np.cos(np.radians(tilt)), np.sin(np.radians(tilt))
    g = cv2.GaussianBlur(cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32), (0, 0), 3); k = np.linspace(.88, 1.12, 161)
    z = (np.abs(np.cos(t)) ** sq + np.abs(np.sin(t)) ** sq) ** (-1 / sq); ex, ey = rx * W * z * np.cos(t), ry * W * z * np.sin(t); px, py = c * ex - s * ey, s * ex + c * ey
    X = (cx * W + px[:, None] * k).astype(np.float32); Y = (cy * W + py[:, None] * k).astype(np.float32)
    pr = cv2.remap(g, X, Y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); d = np.linalg.norm(pr[:, 6:] - pr[:, :-6], axis=2); d = np.pad(d, ((0, 0), (3, 3)))
    off = (X < 3) | (X > W - 4) | (Y < 3) | (Y > im.shape[0] - 4); d[off] = 0; e = np.minimum(d, 40) * (1 - .35 * np.abs(k - 1) / .12); e = np.vstack([e, e])
    cost = np.zeros_like(e); back = np.zeros(e.shape, int); cost[0] = -e[0]; st = np.arange(-3, 4)
    for i in range(1, len(e)):
        o = np.stack([np.roll(cost[i - 1], j) + abs(j) * 2.5 for j in st]); o[:, :3] += 0; b = o.argmin(0); cost[i] = o.min(0) - e[i]; back[i] = -st[b]
    j = int(cost[-1].argmin()); path = np.zeros(len(e), int)
    for i in range(len(e) - 1, -1, -1): path[i] = j; j = int(np.clip(j + back[i][j], 0, len(k) - 1))
    r = k[np.concatenate([path[N:N + N // 2], path[N // 2:N]])]; F = np.column_stack([np.ones(N)] + [f(q * t) for q in range(1, wav + 1) for f in (np.cos, np.sin)]); w = np.ones(N)
    for _ in range(20): co = np.linalg.lstsq(F * w[:, None], r * w, rcond=None)[0]; w = 1 / np.sqrt(1 + ((r - F @ co) / .006) ** 2)
    r = F @ co - 4 / (rx * W); return np.column_stack([cx * W + px * r, cy * W + py * r])


def soft(shape, pts, k=12):
    """Fill a hand-drawn line (fractions of the width) and round off its corners."""
    m = np.zeros(np.add(shape[:2], 800), np.uint8); cv2.fillPoly(m, [(np.array(pts) * shape[1] + 400).astype(np.int32)], 255)
    m = cv2.GaussianBlur(m, (0, 0), k); return cv2.GaussianBlur((m > 127).astype(np.uint8) * 255, (0, 0), 1.5)[400:-400, 400:-400]


def group(im, a, cols, keep):
    """Lift out each separate piece and set them closer together in a neat grid."""
    m = free(a, True); lab, n = nd.label(m > 128); B = nd.find_objects(lab); n = len(keep); c = max(max(b[0].stop - b[0].start, b[1].stop - b[1].start) for b in B) + 70
    H, W = -(-n // cols) * c, cols * c; I = np.zeros((H, W, 3), np.uint8); M = np.zeros((H, W), np.uint8)
    for k, j in enumerate(keep):
        b = B[j]; h, w = b[0].stop - b[0].start, b[1].stop - b[1].start; y, x = k // cols * c + (c - h) // 2, k % cols * c + (c - w) // 2 + (18 if k // cols % 2 else -18); x = max(0, min(x, W - w))
        I[y:y + h, x:x + w] = im[b]; M[y:y + h, x:x + w] = np.where(lab[b] == j + 1, m[b], 0)
    return I, M


def apiece(im, cols, *each):
    """Several things the automatic cut-out would miss, each found by its own edge and set closer together in a grid."""
    G = [(fill(im.shape, snap(im, *e, 0, 5), 1.1), e) for e in each]; W = im.shape[1]; c = int(max(max(e[2], e[3]) for e in each) * 2.16 * W); H, L = -(-len(each) // cols) * c, cols * c; I = np.zeros((H, L, 3), np.uint8); M = np.zeros((H, L), np.uint8)
    for k, (m, e) in enumerate(G):
        x, y = int(e[0] * W), int(e[1] * W); h = c // 2; p = lambda z: cv2.copyMakeBorder(z, c, c, c, c, cv2.BORDER_CONSTANT)[y + c - h:y + c - h + c, x + c - h:x + c - h + c]; r, q = k // cols * c, k % cols * c
        I[r:r + c, q:q + c], M[r:r + c, q:q + c] = p(im), p(m)
    return I, M


def beside(im, rough):
    """Something next to the dish, like bread on the same plate, found inside a rough outline by how different it looks."""
    f = 960 / im.shape[1]; s = cv2.resize(im, None, fx=f, fy=f, interpolation=cv2.INTER_AREA); k = np.zeros(s.shape[:2], np.uint8)
    cv2.fillPoly(k, [(np.array(rough) * 960).astype(np.int32)], 1); g = np.where(k > 0, cv2.GC_PR_FGD, cv2.GC_BGD).astype(np.uint8)
    g[cv2.erode(k, np.ones((5, 5), np.uint8), iterations=14) > 0] = cv2.GC_FGD; cv2.setRNGSeed(1); cv2.grabCut(s, g, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
    n, lab, st, _ = cv2.connectedComponentsWithStats((g % 2 == 1).astype(np.uint8)); m = np.where(lab == 1 + st[1:, 4].argmax(), 255, 0).astype(np.float32)
    return np.clip((cv2.resize(cv2.GaussianBlur(m, (0, 0), 1.4), im.shape[1::-1], interpolation=cv2.INTER_CUBIC) - 128) * 2.2 + 105, 0, 255).astype(np.uint8)


def glass(im, m):
    """Empty glass shot on white: let the background through it, and keep its dark lines and a little shine."""
    f = cv2.GaussianBlur(im, (0, 0), 1.2).astype(np.float32); t = np.clip((f[:, :, 2] - f[:, :, 0] - 7) / 11, 0, 1); full = cv2.GaussianBlur(t * t * (3 - 2 * t), (0, 0), 2)  # the drink is warmer than the glass
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41)); body = cv2.morphologyEx(cv2.resize((full > .5).astype(np.uint8), None, fx=.25, fy=.25, interpolation=cv2.INTER_NEAREST), cv2.MORPH_OPEN, k)  # without the straw
    hull = np.zeros(full.shape, np.uint8); cv2.fillConvexPoly(hull, cv2.convexHull(cv2.findNonZero(body)) * 4, 1); full = np.maximum(full, cv2.GaussianBlur(hull.astype(np.float32), (0, 0), 3))[..., None]
    light = im.astype(np.float32).mean(2, keepdims=True); white = np.percentile(light[(m > 200) & (full[..., 0] < .05)], 90)
    dark = np.clip(1 - light / white, 0, 1); thin = .16 + dark * .84; a = full + (1 - full) * thin
    return np.clip((im * full + 255 * .16 * (1 - full)) / a, 0, 255).astype(np.uint8), (m * a[..., 0]).astype(np.uint8)


def one(name):
    i = PICK[name]; im = cv2.imread(f'{P}big/{i}.jpg'); how = HOW[name]
    al = cv2.imread(f'{P}cutout/{i}.png', cv2.IMREAD_UNCHANGED)
    if how[0] == 'in':  # the oval is given inside the automatic shape's box
        y, x = np.where(free(al[:, :, 3]) > 128); w = (x.max() - x.min()) / im.shape[1]; x0, y0 = x.min() / im.shape[1], y.min() / im.shape[1]
        how = ('snap', x0 + how[1] * w, y0 + how[2] * w, how[3] * w, how[4] * w, *how[5:])
    if name == 'banana-oat-pancakes':  # cut free of its plate, which runs behind a fork and a bowl
        q0 = [(58, 385), (60, 410), (72, 446), (90, 450), (235, 451), (262, 447), (290, 443), (340, 439), (388, 430), (404, 438), (424, 440), (444, 434), (455, 418), (458, 400), (475, 384), (487, 362), (489, 330), (492, 290), (500, 240), (520, 180), (520, -400), (-300, -400), (40, 200), (70, 350)]; q = np.array(q0) / .4 + (300, 1000)
        k = np.zeros(im.shape[:2], np.uint8); cv2.fillPoly(k, [q.astype(np.int32)], 255); al[:, :, 3] = np.minimum(al[:, :, 3], k)
    if how[0] == 'free': m = free(al[:, :, 3])
    elif how[0] == 'all': m = np.minimum(free(al[:, :, 3], True), 255 - soft(im.shape, how[1], 3))
    elif how[0] == 'beside': m = np.maximum(fill(im.shape, snap(im, *how[1]), 1.1), beside(im, how[2]))
    elif how[0] == 'apiece': im, m = apiece(im, *how[1:])
    elif how[0] == 'group': im, m = group(im, al[:, :, 3], *how[1:])
    elif how[0] == 'ovals': m = np.max([soft(im.shape, [(x + a * np.cos(t), y + b * np.sin(t)) for t in np.linspace(0, 2 * np.pi, 400)], 3) for x, y, a, b in how[1:]], axis=0)
    elif how[0] == 'line':
        m = soft(im.shape, np.column_stack(splev(np.linspace(0, 1, 500), splprep(np.array(how[2] + how[2][:1]).T, s=(.00005 if name == "fish-and-chips" else .0004), per=1)[0])))
        for h in how[3:]: m = np.minimum(m, 255 - soft(im.shape, h, 3))
        if how[1] is not None: m = (np.maximum if how[1] else np.minimum)(m, free(al[:, :, 3]))
        if name == 'fish-and-chips':  # the automatic edge is better round the batter and chips, but not round the white pots
            t = np.clip((al[:, :, 3].astype(np.float32) - 110) * 2.2, 0, 255).astype(np.uint8); w = im.shape[1]; inner = cv2.erode((m > 128).astype(np.uint8), np.ones((3, 3), np.uint8), iterations=70)
            t[inner > 0] = 255; t[int(.43 * w):int(.67 * w)] = 255; m = np.minimum(m, t); keep = cv2.morphologyEx((m > 90).astype(np.uint8), cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))
            n, lab, st, _ = cv2.connectedComponentsWithStats(keep); m = np.where(cv2.dilate((lab == 1 + st[1:, 4].argmax()).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0, m, 0).astype(np.uint8)
    else: m = fill(im.shape, round_outline(al[:, :, 3], 4, how[1])[0] if how[0] == 'round' else snap(im, *how[1:]), 1.1)
    if how[-1] == 'glass': im, m = glass(im, m)
    big = f'{P}big2/{i}.jpg'
    if os.path.exists(big):
        im = cv2.imread(big); m = cv2.resize(m, im.shape[1::-1], interpolation=cv2.INTER_CUBIC)
    y, x = np.where(m > 8); a, b, c, d = y.min(), y.max() + 1, x.min(), x.max() + 1; out = np.dstack([im, m])[a:b, c:d]
    f = 1500 / out.shape[1]
    if f < 1: out = cv2.resize(out, None, fx=f, fy=f, interpolation=cv2.INTER_AREA)
    cv2.imwrite(f'{P}clean-{name}.png', out); return name, out.shape, round((d - c) / 1)


if __name__ == '__main__':
    names = sys.argv[1:] or [n for n in HOW if n in PICK]
    with ThreadPoolExecutor(3) as ex: R = list(ex.map(one, names))
    print(*(f'{n}:{w}' for n, _, w in R)); C = 8; H = -(-len(R) // C); S = np.full((H * 250, C * 250, 3), (208, 90, 255), np.uint8)
    for k, (n, _, _) in enumerate(R):
        q = cv2.imread(f'{P}clean-{n}.png', cv2.IMREAD_UNCHANGED); f = 242 / max(q.shape[:2]); q = cv2.resize(q, None, fx=f, fy=f, interpolation=cv2.INTER_AREA); y, x = k // C * 250, k % C * 250
        z = S[y:y + q.shape[0], x:x + q.shape[1]]; z[:] = z * (1 - q[:, :, 3:] / 255) + q[:, :, :3] * (q[:, :, 3:] / 255); cv2.putText(S, n, (x + 2, y + 246), 0, .42, (0, 0, 0), 1, cv2.LINE_AA)
    cv2.imwrite(P + 'clean.png', S)
