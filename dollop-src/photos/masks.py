"""Tidy cut-outs: a smooth, solid outline for each dish, saved as see-through PNGs."""
import os
import numpy as np, cv2
P = os.environ.get('PHOTOS', '/tmp/photos') + '/'


def smooth_closed(pts, n=1600):
    """Catmull-Rom through the points, round and back to the start."""
    p = np.array(pts, float); m = len(p); out = []
    k = max(4, n // m)
    for i in range(m):
        a, b, c, d = p[i - 1], p[i], p[(i + 1) % m], p[(i + 2) % m]
        for t in np.linspace(0, 1, k, endpoint=False):
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    return np.array(out)


def fill(shape, poly, soft=1.2):
    s = 4; h, w = shape[:2]; m = np.zeros((h, w), np.uint8)
    cv2.fillPoly(m, [np.round(poly * 2**s).astype(np.int32)], 255, cv2.LINE_AA, s)
    return cv2.GaussianBlur(m, (0, 0), soft)


def round_outline(alpha, inset, order=5):
    """The rim as a smooth curve: a few waves fitted to its distance from the middle, ignoring stray bits."""
    m = (alpha > 128).astype(np.uint8); n, lab, st, cen = cv2.connectedComponentsWithStats(m)
    m = (lab == 1 + np.argmax(st[1:, 4])).astype(np.uint8)
    hull = cv2.convexHull(max(cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea))[:, 0].astype(float)
    (cx, cy), _, _ = cv2.fitEllipse(hull.astype(np.float32))
    big = np.zeros_like(m); cv2.fillPoly(big, [np.round(hull).astype(np.int32)], 1)
    c = max(cv2.findContours(big, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)[:, 0].astype(float)
    th = np.arctan2(c[:, 1] - cy, c[:, 0] - cx); r = np.hypot(c[:, 1] - cy, c[:, 0] - cx)
    F = lambda t: np.column_stack([np.ones_like(t)] + [f(k * t) for k in range(1, order + 1) for f in (np.cos, np.sin)])
    w = np.ones_like(r)
    for _ in range(25):
        co = np.linalg.lstsq(F(th) * w[:, None], r * w, rcond=None)[0]; e = r - F(th) @ co; w = 1 / np.sqrt(1 + (e / 3) ** 2)
    t = np.linspace(-np.pi, np.pi, 1600, endpoint=False); R = F(t) @ co - inset
    return np.column_stack([cx + R * np.cos(t), cy + R * np.sin(t)]), (cx, cy)


SHAK = [(172, 868), (238, 862), (262, 842), (300, 815), (345, 803), (385, 815), (388, 842), (378, 866), (402, 874), (425, 862), (440, 838), (456, 846), (472, 868), (520, 850), (570, 825), (600, 818),
        (630, 826), (643, 838), (700, 830), (760, 828), (820, 830), (870, 835), (905, 815), (960, 795), (1030, 782), (1075, 774), (1110, 779), (1180, 791), (1235, 806), (1270, 831), (1283, 860), (1296, 879),
        (1360, 869), (1450, 869), (1482, 870), (1500, 857), (1520, 871), (1545, 906), (1561, 960), (1562, 1030), (1554, 1080), (1534, 1120), (1500, 1160), (1480, 1203),
        (1500, 1240), (1545, 1320), (1590, 1410), (1625, 1500), (1655, 1590), (1675, 1680), (1683, 1760), (1680, 1850), (1660, 1930), (1620, 2030), (1560, 2110), (1480, 2190), (1380, 2260), (1260, 2320),
        (1116, 2365), (960, 2385), (830, 2385), (700, 2365), (594, 2345), (470, 2300), (360, 2245), (260, 2165), (180, 2085), (110, 1985), (65, 1900), (30, 1790), (12, 1690), (5, 1580), (4, 1480),
        (10, 1390), (25, 1290), (45, 1210), (75, 1130), (95, 1085), (113, 1055), (117, 1030), (105, 1000), (100, 985), (125, 965), (150, 945), (160, 915)]


def main():
    for name, i, inset in (('shakshuka', 28581598, 0), ('pad-thai', 34723306, 4), ('butter-chicken', 37295815, 4)):
        im = cv2.imread(f'{P}big/{i}.jpg')
        if name == 'shakshuka': poly = smooth_closed(SHAK)
        else:
            a = cv2.imread(f'{P}cutout/{i}.png', cv2.IMREAD_UNCHANGED)[:, :, 3]; poly, (cx, cy) = round_outline(a, inset, 2 if name == 'pad-thai' else 5)
            if name == 'butter-chicken':  # a bud hangs over the rim at the top: borrow the clean rim next to it
                turn = cv2.warpAffine(im, cv2.getRotationMatrix2D((cx, cy), 27, 1), im.shape[1::-1], flags=cv2.INTER_CUBIC)
                m = np.zeros(im.shape[:2], np.float32); R = np.hypot(*(poly - (cx, cy)).T).mean()
                yy, xx = np.mgrid[:im.shape[0], :im.shape[1]]; ang = np.degrees(np.arctan2(yy - cy, xx - cx)); rr = np.hypot(yy - cy, xx - cx)
                m = np.clip((13 - abs(ang + 101.5)) / 2.5, 0, 1) * np.clip((rr - R * .86) / 25, 0, 1); m = m[..., None].astype(np.float32)
                im = (im * (1 - m) + turn * m).astype(np.uint8)
        al = fill(im.shape, poly); x0, y0 = np.maximum(np.floor(poly.min(0)).astype(int) - 6, 0); x1, y1 = np.ceil(poly.max(0)).astype(int) + 6
        out = np.dstack([im, al])[y0:y1, x0:x1]; cv2.imwrite(f'{P}clean-{name}.png', out)
        print(name, out.shape)


if __name__ == '__main__': main()
