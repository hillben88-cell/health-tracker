"""One tidy see-through PNG per dish. Outlines are found on the 2400px photo and applied to a sharper copy if there is one.
round  = smooth rim from the automatic cut-out      free = the automatic shape itself, holes filled
snap   = follow the plate's edge near a rough oval (cx, cy, rx, ry, tilt as fractions of width; wav = how wavy)"""
import json, sys, os, numpy as np, cv2
from scipy import ndimage as nd
from concurrent.futures import ThreadPoolExecutor
from masks import fill, round_outline, P
PICK = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pexels.json')))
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
    'veggie-chilli': ('snap', .48, .645, .395, .405, 0, 3), 'momos': ('snap', .5, .303, .285, .243, 0, 3), 'pesto-pasta': ('in', .452, .342, .452, .307, 0, 3), 'hummus-proper': ('snap', .455, .243, .158, .123, 0, 5), 'chocolate-brownies': ('free',),
}


def free(a):
    m = a > 110; m = nd.binary_opening(m, iterations=6); lab, n = nd.label(m); m = lab == 1 + np.argmax(nd.sum(m, lab, range(1, n + 1)))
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
    else: m = fill(im.shape, round_outline(al[:, :, 3], 4, how[1])[0] if how[0] == 'round' else snap(im, *how[1:]), 1.1)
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
