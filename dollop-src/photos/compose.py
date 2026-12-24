"""Put each clean cut-out on Dollop's own coloured background, lit from the top left like the other pictures."""
import json, os, sys, numpy as np, cv2
HERE = os.path.dirname(os.path.abspath(__file__)); P = os.environ.get('PHOTOS', '/tmp/photos') + '/'; W, H = 1200, 1500
rgb = lambda *c: np.array(c[::-1], np.float32)
#            top left              bottom                 dish width, middle x, y, white balance (r,g,b), brightness, colour, softer greys
COL = json.load(open(HERE + '/../images.json'))
hx = lambda s: np.array([int(s[i:i + 2], 16) for i in (5, 3, 1)], np.float32)
# dish: width, brightness, colour, middle y, middle x ; anything missing uses the first line
D = dict(w=.94, b=1.07, c=1.08, y=.49, x=.5); T = json.load(open(HERE + '/tune.json'))
LOOK = {}
for n in json.load(open(HERE + '/pexels.json')):
    t = {**D, **T.get(n, {})}; LOOK[n] = (hx(COL[n][0]), hx(COL[n][1]), t['w'], t['x'], t['y'], t.get('wb', (1, 1, 1)), t['b'], t['c'])


def shift(m, dx, dy, blur): return cv2.GaussianBlur(cv2.warpAffine(m, np.float32([[1, 0, dx], [0, 1, dy]]), (W, H)), (0, 0), blur)


if len(sys.argv) > 1: LOOK = {k: LOOK[k] for k in sys.argv[1:]}
for name, (a, b, width, mx, my, wb, bright, col) in LOOK.items():
    im = cv2.imread(f'{P}clean-{name}.png', cv2.IMREAD_UNCHANGED); im = im[:, ::-1] if T.get(name, {}).get('flip') else im; s = width * W / im.shape[1]
    im = cv2.resize(im, None, fx=s, fy=s, interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC); h, w = im.shape[:2]
    if h > .8 * H: f = .8 * H / h; im = cv2.resize(im, None, fx=f, fy=f, interpolation=cv2.INTER_AREA); h, w = im.shape[:2]
    c = im[:, :, :3].astype(np.float32) * np.array(wb[::-1], np.float32)
    x = np.clip(c * bright / 255, 0, 1.4); x = np.where(x > .8, .8 + .2 * np.tanh((x - .8) / .2), x)  # brighter without burning out the whites
    g = x.mean(2, keepdims=True); c = np.clip(g + (x - g) * col, 0, 1) * 255
    fine = c - cv2.GaussianBlur(c, (0, 0), 1.4); c = np.clip(c + .35 * fine, 0, 255)
    x0, y0 = int(W * mx - w / 2), int(H * my - h / 2); al = np.zeros((H, W), np.float32); dish = np.zeros((H, W, 3), np.float32)
    e = min(w, W - x0)  # a photo cropped at the right can run off the edge
    al[y0:y0 + h, x0:x0 + e] = im[:, :e, 3] / 255; dish[y0:y0 + h, x0:x0 + e] = c[:, :e]
    yy, xx = np.mgrid[:H, :W].astype(np.float32); t = np.clip(.15 * xx / W + .85 * yy / H, 0, 1)[..., None]; bg = a * (1 - t) + b * t
    shade = 1 - (1 - .44 * shift(al, 78, 100, 30)) * (1 - .34 * shift(al, 26, 34, 13)) * (1 - .22 * shift(al, 6, 9, 5))
    dark = bg * bg / 255 * .62 + bg * .18  # a deeper version of the same colour, not grey
    out = bg * (1 - shade[..., None]) + dark * shade[..., None]
    out = out * (1 - al[..., None]) + dish * al[..., None]
    out = cv2.resize(out.astype(np.uint8), (800, 1000), interpolation=cv2.INTER_AREA); cv2.imwrite(f'{P}final/{name}.png', out)
C = 10; N = list(LOOK); S = np.full((-(-len(N) // C) * 250, C * 200, 3), 255, np.uint8)
for k, n in enumerate(N): S[k // C * 250:k // C * 250 + 245, k % C * 200:k % C * 200 + 196] = cv2.resize(cv2.imread(f'{P}final/{n}.png'), (196, 245), interpolation=cv2.INTER_AREA)
cv2.imwrite(P + 'final.png', S); print(*N)
