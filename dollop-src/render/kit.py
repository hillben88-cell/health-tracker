"""Dollop food renderer: a small kit for building plates of food in Blender and path-tracing them.

Everything is generated: vessels are turned on a lathe, ingredients are little meshes, and each piece is
dropped onto a height field so it rests on whatever is already on the plate.
"""
import bpy, math
import numpy as np

TAU = math.tau

# ------------------------------------------------------------------ noise
_grids = {}
def _grid(seed):
    if seed not in _grids:
        _grids[seed] = np.random.default_rng(seed + 991).random((32, 32, 32))
    return _grids[seed]

def vnoise(P, seed=0):
    P = np.asarray(P, float); g = _grid(seed % 40)
    i = np.floor(P).astype(int); f = P - i; f = f * f * (3 - 2 * f)
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2])
                out = out + w * g[(i[:, 0] + dx) % 32, (i[:, 1] + dy) % 32, (i[:, 2] + dz) % 32]
    return out * 2 - 1

def fbm(P, scale=1.0, octaves=3, seed=0):
    P = np.asarray(P, float) * scale; a = 1.0; t = 0; tot = 0
    for o in range(octaves):
        t = t + a * vnoise(P + o * 17.3, seed + o); tot += a; a *= .5; P = P * 2.03
    return t / tot

# ------------------------------------------------------------------ mesh primitives: a part is (V, quads, tris, T, material)
def part(V, Q=None, T3=None, t=None, mat='default'):
    V = np.asarray(V, float)
    Q = np.zeros((0, 4), int) if Q is None else np.asarray(Q, int).reshape(-1, 4)
    T3 = np.zeros((0, 3), int) if T3 is None else np.asarray(T3, int).reshape(-1, 3)
    t = np.zeros(len(V)) if t is None else np.broadcast_to(np.asarray(t, float), (len(V),)).copy()
    return [V, Q, T3, t, mat]

def grid_faces(nu, nv, wrap_u=False, wrap_v=False):
    us = np.arange(nu if wrap_u else nu - 1); vs = np.arange(nv if wrap_v else nv - 1)
    a, b = np.meshgrid(us, vs, indexing='ij'); a = a.ravel(); b = b.ravel()
    a2 = (a + 1) % nu; b2 = (b + 1) % nv
    return np.stack([a * nv + b, a2 * nv + b, a2 * nv + b2, a * nv + b2], 1)

_cube_cache = {}
def _cube(n):
    if n in _cube_cache: return _cube_cache[n]
    s = np.linspace(-1, 1, n + 1); Vs = []; Fs = []; off = 0
    a, b = np.meshgrid(s, s, indexing='ij'); a = a.ravel(); b = b.ravel(); o = np.ones_like(a)
    for ax in range(3):
        for sg in (-1, 1):
            c = [None] * 3; c[ax] = o * sg; c[(ax + 1) % 3] = a * sg; c[(ax + 2) % 3] = b
            Vs.append(np.stack(c, 1)); Fs.append(grid_faces(n + 1, n + 1) + off); off += len(a)
    V = np.concatenate(Vs); F = np.concatenate(Fs)
    key = np.round(V, 6); u, inv = np.unique(key, axis=0, return_inverse=True)
    _cube_cache[n] = (u, inv.ravel()[F]); return _cube_cache[n]

def rbox(hx, hy, hz, b, n=8, mat='default'):
    """Box with half sizes h and edge radius b. b = min(h) gives a pill, all equal gives a sphere."""
    h = np.array([hx, hy, hz], float); b = min(b, h.min())
    C, F = _cube(n); inner = np.clip(C * h, -(h - b), h - b)
    # push the subdivision towards the edges so the rounding is smooth
    S = np.sign(C) * np.abs(C) ** .8 * h; inner = np.clip(S, -(h - b), h - b)
    d = S - inner; l = np.linalg.norm(d, axis=1, keepdims=True)
    fall = C / np.linalg.norm(C, axis=1, keepdims=True)
    d = np.where(l > 1e-9, d / np.maximum(l, 1e-9), fall)
    return part(inner + d * b, F, mat=mat)

def ball(r=1, n=8, mat='default', sx=1, sy=1, sz=1):
    C, F = _cube(n); V = C / np.linalg.norm(C, axis=1, keepdims=True) * r
    return part(V * [sx, sy, sz], F, mat=mat)

def lathe(prof, seg=96, mat='default', sq=0, ay=1.0, a0=0, a1=TAU, t=None):
    """Turn a profile [(r, z), ...] round z. sq > 0 squares the plan off; a0..a1 cuts a wedge."""
    prof = np.asarray(prof, float); full = abs(a1 - a0 - TAU) < 1e-6
    n = seg if full else max(3, int(seg * (a1 - a0) / TAU)) + 1
    th = a0 + (a1 - a0) * np.arange(n) / (n if full else n - 1)
    m = np.ones(n) if not sq else (np.abs(np.cos(th)) ** sq + np.abs(np.sin(th)) ** sq) ** (-1 / sq)
    R = prof[:, 0][None] * m[:, None]
    V = np.stack([R * np.cos(th)[:, None], R * np.sin(th)[:, None] * ay, np.repeat(prof[:, 1][None], n, 0)], 2).reshape(-1, 3)
    tt = np.linspace(0, 1, len(prof)) if t is None else np.asarray(t, float)
    return part(V, grid_faces(n, len(prof), wrap_u=full), t=np.tile(tt, n), mat=mat)

def smooth_prof(pts, n=8):
    """Catmull-Rom through profile points."""
    P = np.asarray(pts, float); P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
    for i in range(1, len(P) - 2):
        for s in np.linspace(0, 1, n, endpoint=False):
            a, b, c, d = P[i - 1:i + 3]
            out.append(.5 * ((2 * b) + (-a + c) * s + (2 * a - 5 * b + 4 * c - d) * s * s + (-a + 3 * b - 3 * c + d) * s ** 3))
    out.append(P[-2]); return np.array(out)

def tube(path, rad, seg=8, mat='default', cap=True, flat=1.0, t='len'):
    P = np.asarray(path, float); n = len(P); rad = np.broadcast_to(np.asarray(rad, float), (n,))
    T = np.gradient(P, axis=0); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
    ref = np.array([0, 0, 1.0]); N = np.cross(T, ref); bad = np.linalg.norm(N, axis=1) < 1e-3
    N[bad] = np.cross(T[bad], [1.0, 0, 0]); N /= np.linalg.norm(N, axis=1, keepdims=True)
    for i in range(1, n):
        if N[i] @ N[i - 1] < 0: N[i] = -N[i]
    B = np.cross(T, N); a = TAU * np.arange(seg) / seg
    V = (P[:, None] + rad[:, None, None] * (np.cos(a)[None, :, None] * N[:, None] + flat * np.sin(a)[None, :, None] * B[:, None])).reshape(-1, 3)
    Q = grid_faces(n, seg, wrap_v=True)
    tt = np.repeat(np.linspace(0, 1, n), seg) if t == 'len' else np.tile((np.sin(a) + 1) / 2, n)
    tr = None
    if cap:
        V = np.vstack([V, P[0] - T[0] * rad[0] * .4, P[-1] + T[-1] * rad[-1] * .4]); k = n * seg
        s = np.arange(seg); tr = np.vstack([np.stack([np.full(seg, k), (s + 1) % seg, s], 1), np.stack([np.full(seg, k + 1), k - seg + s, k - seg + (s + 1) % seg], 1)])
        tt = np.concatenate([tt, [0, 1]])
    return part(V, Q, tr, tt, mat)

def disc(r=1, rings=24, seg=96, mat='default', sq=0, ay=1.0):
    p = np.stack([np.linspace(r, 0.0001, rings), np.zeros(rings)], 1)
    return lathe(p, seg, mat, sq, ay)

def lobed(n=3, depth=.35, r=1, sharp=1.0, rings=5, seg=54, mat='leaf', stretch=1.0, curl=.12, seed=0):
    """Flat leaf with n rounded lobes; t runs from the midrib out."""
    th = np.linspace(-math.pi, math.pi, seg, endpoint=False)
    lob = np.abs(np.cos(th * n / 2)) ** sharp
    R = r * (1 - depth + depth * lob) * (1 - .55 * np.exp(-((np.abs(th) - math.pi) / .45) ** 2))
    R = R * (1 + .05 * np.sin(th * 13 + seed))
    k = np.linspace(0, 1, rings)[:, None]
    X = (k * R * np.cos(th) * stretch).ravel(); Y = (k * R * np.sin(th)).ravel()
    Z = curl * (X ** 2 * .6 - np.abs(Y) * .5 + .5 * np.sin(X * 5 + seed) * np.abs(Y)) 
    V = np.stack([X + r * .8, Y, Z], 1)
    return part(V, grid_faces(rings, seg, wrap_v=True), t=np.repeat(k.ravel(), seg), mat=mat)

def leaf(L=1, W=.5, bend=.3, cup=.25, nu=12, nv=7, mat='leaf', point=.6, wav=0, seed=0, tooth=0):
    u = np.linspace(0, 1, nu); v = np.linspace(-1, 1, nv)
    w = np.sin(np.pi * u ** point) ** .85 * W / 2 + .004
    if tooth: w = w * (1 + tooth * np.sin(u * 34))
    U, Vv = np.meshgrid(u, v, indexing='ij'); Y = Vv * w[:, None]
    ang = bend * U; X = L * np.sin(ang + 1e-6) / (bend + 1e-6); Z = -L * (1 - np.cos(ang)) / (bend + 1e-6)
    Z = Z + cup * np.abs(Y) + wav * np.sin(U * 14 + seed) * np.abs(Vv) * W
    return part(np.stack([X, Y, Z], 2).reshape(-1, 3), grid_faces(nu, nv), t=np.abs(Vv).ravel(), mat=mat)

# ------------------------------------------------------------------ transforms on parts
def rotz(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.0]])
def roty(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1.0, 0], [-s, 0, c]])
def rotx(a): c, s = math.cos(a), math.sin(a); return np.array([[1.0, 0, 0], [0, c, -s], [0, s, c]])
def xf(p, M=None, s=1.0, o=(0, 0, 0)):
    V = p[0] * s
    if M is not None: V = V @ np.asarray(M).T
    return [V + np.asarray(o, float), p[1], p[2], p[3], p[4]]
def lump(p, amp=.1, scale=2.0, seed=0, octaves=3):
    """Push vertices in and out along their direction from the centre."""
    V = p[0]; c = V.mean(0); d = V - c; l = np.linalg.norm(d, axis=1, keepdims=True); r = l.mean()
    n = fbm(V / r + seed * 3.7, scale, octaves, seed)
    return [V + d / np.maximum(l, 1e-9) * (n * amp * r)[:, None], p[1], p[2], p[3], p[4]]
def with_t(p, fn): return [p[0], p[1], p[2], np.clip(fn(p[0]), 0, 1), p[4]]
def remat(p, m): return [p[0], p[1], p[2], p[3], m]

# ------------------------------------------------------------------ materials
def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)
def mixhex(a, b, k):
    a = a.lstrip('#'); b = b.lstrip('#')
    return ''.join('%02x' % round(int(a[i:i + 2], 16) * (1 - k) + int(b[i:i + 2], 16) * k) for i in (0, 2, 4))

MATS = {}
def sauced(name, hexc, k=.4):
    """The same ingredient, coated in a sauce."""
    n = f'{name}~{hexc}'
    if n not in MATS:
        d = dict(MATS[name]); d['stops'] = [(p, mixhex(c, hexc, k)) for p, c in d['stops']]; d['coat'] = max(d['coat'], .75); d['rough'] = min(d['rough'], .26)
        if d['spots']: c, a, b, e = d['spots']; d['spots'] = (mixhex(c, hexc, k * .8), a, b, e)
        MATS[n] = d
    return n
def defmat(name, stops, rough=.5, sss=0, coat=0, var=.12, spots=None, bump=None, trans=0, metal=0, spec=.5, glass=False, sheen=0):
    """stops: colours along the t attribute. spots: (colour, scale, coverage 0-1, softness). bump: (strength, scale)."""
    if isinstance(stops, str): stops = [(0, stops)]
    MATS[name] = dict(stops=stops, rough=rough, sss=sss, coat=coat, var=var, spots=spots, bump=bump, trans=trans, metal=metal, spec=spec, glass=glass, sheen=sheen)
    return name

def make_mat(name):
    d = MATS[name]; m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links; N.clear()
    out = N.new('ShaderNodeOutputMaterial'); bs = N.new('ShaderNodeBsdfPrincipled'); L.new(bs.outputs[0], out.inputs[0])
    if d['glass']:
        tr = N.new('ShaderNodeBsdfTransparent'); gl = N.new('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value = .02
        fr = N.new('ShaderNodeFresnel'); fr.inputs[0].default_value = 1.45; mx = N.new('ShaderNodeMixShader')
        tr.inputs[0].default_value = lin(d['stops'][0][1])
        L.new(fr.outputs[0], mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(gl.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], out.inputs[0])
        return m
    at = N.new('ShaderNodeAttribute'); at.attribute_name = 't'
    rp = N.new('ShaderNodeValToRGB'); el = rp.color_ramp.elements; st = d['stops']
    el[0].position = st[0][0]; el[0].color = lin(st[0][1])
    if len(st) == 1: el.remove(el[1])
    else:
        el[1].position = st[-1][0]; el[1].color = lin(st[-1][1])
        for p, c in st[1:-1]: e = el.new(p); e.color = lin(c)
    L.new(at.outputs['Fac'], rp.inputs[0]); col = rp.outputs[0]
    tc = N.new('ShaderNodeTexCoord')
    if d['spots']:
        c, sc, cov, soft = d['spots']
        nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = sc; nz.inputs['Detail'].default_value = 5
        L.new(tc.outputs['Object'], nz.inputs['Vector'])
        r2 = N.new('ShaderNodeValToRGB'); e = r2.color_ramp.elements; mid = .72 - cov * .44
        soft = soft * .5; e[0].position = max(0, mid - soft / 2); e[1].position = min(1, mid + soft / 2); L.new(nz.outputs[0], r2.inputs[0])
        mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(r2.outputs[0], mx.inputs[0]); L.new(col, mx.inputs[6]); mx.inputs[7].default_value = lin(c); col = mx.outputs[2]
    if d['var']:
        ge = N.new('ShaderNodeNewGeometry'); mr = N.new('ShaderNodeMapRange'); mr.inputs[3].default_value = 1 - d['var']; mr.inputs[4].default_value = 1 + d['var'] * .8
        L.new(ge.outputs['Random Per Island'], mr.inputs[0]); hs = N.new('ShaderNodeHueSaturation'); L.new(mr.outputs[0], hs.inputs['Value']); L.new(col, hs.inputs['Color']); col = hs.outputs[0]
    L.new(col, bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value = d['rough']; bs.inputs['Metallic'].default_value = d['metal']; bs.inputs['Specular IOR Level'].default_value = d['spec']
    bs.inputs['Coat Weight'].default_value = d['coat']; bs.inputs['Coat Roughness'].default_value = .08
    if d['sheen']: bs.inputs['Sheen Weight'].default_value = d['sheen']
    if d['sss']:
        bs.inputs['Subsurface Weight'].default_value = d['sss']; bs.inputs['Subsurface Scale'].default_value = .05; bs.inputs['Subsurface Radius'].default_value = (1, .5, .3)
    if d['bump']:
        s, sc = d['bump']; nb = N.new('ShaderNodeTexNoise'); nb.inputs['Scale'].default_value = sc; nb.inputs['Detail'].default_value = 4
        L.new(tc.outputs['Object'], nb.inputs['Vector']); bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = s; bp.inputs['Distance'].default_value = .03
        L.new(nb.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], bs.inputs['Normal'])
    if d['trans']:
        tl = N.new('ShaderNodeBsdfTranslucent'); L.new(col, tl.inputs[0]); mx = N.new('ShaderNodeMixShader'); mx.inputs[0].default_value = d['trans']
        L.new(bs.outputs[0], mx.inputs[1]); L.new(tl.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], out.inputs[0])
    return m

# ------------------------------------------------------------------ the plate being built
class Plate:
    G = 260; EXT = 1.9
    def __init__(self, seed=0):
        self.rng = np.random.default_rng(seed); self.parts = {}; self.H = np.zeros((self.G, self.G))
        ax = np.linspace(-self.EXT, self.EXT, self.G); self.X, self.Y = np.meshgrid(ax, ax, indexing='ij')
        self.fillr = .8; self.ay = 1.0; self.sq = 0; self.cx = 0; self.cy = 0
    def add(self, p): self.parts.setdefault(p[4], []).append(p)
    def cell(self, xy):
        i = np.clip(((xy + self.EXT) / (2 * self.EXT) * (self.G - 1)).round().astype(int), 0, self.G - 1); return i[:, 0], i[:, 1]
    def hset(self, fn):
        """Raise the height field to fn(x, y) wherever that is higher."""
        self.H = np.maximum(self.H, fn(self.X, self.Y))
    def at(self, x, y): i, j = self.cell(np.array([[x, y]])); return self.H[i[0], j[0]]
    def slope(self, x, y, r=.09):
        k = lambda a, b: np.mean([self.at(a, b), self.at(a + r * .4, b + r * .4), self.at(a - r * .4, b - r * .4)])
        gx = (k(x + r, y) - k(x - r, y)) / (2 * r); gy = (k(x, y + r) - k(x, y - r)) / (2 * r)
        n = np.array([-np.clip(gx, -1, 1), -np.clip(gy, -1, 1), 1.0]); return n / np.linalg.norm(n)
    def drop(self, parts, x, y, rot=None, tilt=.15, sink=.0, s=1.0, follow=.8, soft=94, lift=0, M=None):
        """Lower an ingredient at x, y until it rests on the food below."""
        rng = self.rng; rot = rng.uniform(0, TAU) if rot is None else rot
        R = rotz(rot) if M is None else rotz(rot) @ M
        n = self.slope(x, y) if follow else np.array([0, 0, 1.0]); n = np.array([n[0] * follow, n[1] * follow, 1]) + np.append(rng.normal(0, tilt, 2), 0); n /= np.linalg.norm(n)
        z = np.array([0, 0, 1.0]); v = np.cross(z, n); c = n[2]; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
        A = np.eye(3) + K + K @ K / (1 + c); M2 = A @ R
        ps = [xf(p, M2, s) for p in parts]; allv = np.vstack([p[0] for p in ps]); allv = allv + [x, y, 0]
        i, j = self.cell(allv[:, :2]); gap = self.H[i, j] - allv[:, 2]
        dz = np.percentile(gap, soft) if soft < 100 else gap.max(); dz = dz - sink + lift
        np.maximum.at(self.H, (i, j), allv[:, 2] + dz)
        for p in ps: self.add([p[0] + [x, y, dz], p[1], p[2], p[3], p[4]])
    def spots(self, n, r=None, inner=0, gap=1.0, power=.5):
        """n well-spread points inside the vessel's plan (best candidate sampling)."""
        r = self.fillr if r is None else r; pts = []
        for _ in range(n):
            best = None; bd = -1
            for _ in range(14):
                a = self.rng.uniform(0, TAU); q = inner + (r - inner) * self.rng.uniform() ** power
                m = 1 if not self.sq else (abs(math.cos(a)) ** self.sq + abs(math.sin(a)) ** self.sq) ** (-1 / self.sq)
                p = np.array([q * m * math.cos(a), q * m * math.sin(a) * self.ay]); d = min([np.linalg.norm(p - o) for o in pts], default=9)
                if d > bd: bd = d; best = p
            pts.append(best)
        return [(p[0] + self.cx, p[1] + self.cy) for p in pts]

    def build(self):
        for name, ps in self.parts.items():
            off = 0; V = []; Q = []; R = []; T = []
            for v, q, t3, t, _ in ps: V.append(v); T.append(t); Q.append(q + off); R.append(t3 + off); off += len(v)
            V = np.concatenate(V).astype(np.float32); Q = np.concatenate(Q); R = np.concatenate(R); loops = np.concatenate([Q.ravel(), R.ravel()]).astype(np.int32); nq, nt = len(Q), len(R)
            me = bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(len(loops)); me.loops.foreach_set('vertex_index', loops); me.polygons.add(nq + nt)
            me.polygons.foreach_set('loop_start', np.concatenate([np.arange(nq) * 4, nq * 4 + np.arange(nt) * 3]).astype(np.int32)); me.update(calc_edges=True); me.validate()
            at = me.attributes.new('t', 'FLOAT', 'POINT'); at.data.foreach_set('value', np.concatenate(T).astype(np.float32))
            me.shade_smooth()
            try: me.set_sharp_from_angle(angle=math.radians(48))
            except Exception: pass
            ob = bpy.data.objects.new(name, me); me.materials.append(make_mat(name)); bpy.context.collection.objects.link(ob)

# ------------------------------------------------------------------ studio
def studio(surface, w=880, h=1100, samples=40, elev=58, dist=9.5, lens=115, target=(0, .0, .06), sun=3.6, az=-128):
    sc = bpy.context.scene; r = sc.render; r.engine = 'CYCLES'; r.resolution_x = w; r.resolution_y = h; r.resolution_percentage = 100
    c = sc.cycles; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'
    c.max_bounces = 6; c.diffuse_bounces = 3; c.glossy_bounces = 2; c.transmission_bounces = 4; c.transparent_max_bounces = 8; c.caustics_reflective = False; c.caustics_refractive = False; c.sample_clamp_indirect = 4
    r.film_transparent = False; sc.view_settings.view_transform = 'Khronos PBR Neutral'; sc.view_settings.exposure = -0.12
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; bg = wd.node_tree.nodes.get('Background') or wd.node_tree.nodes.new('ShaderNodeBackground')
    if not wd.node_tree.nodes.get('World Output'):
        o = wd.node_tree.nodes.new('ShaderNodeOutputWorld'); wd.node_tree.links.new(bg.outputs[0], o.inputs[0])
    bg.inputs[0].default_value = (1, .97, .93, 1); bg.inputs[1].default_value = .62
    # a hard key light from behind the plate, as in flash food photography, and a big soft window for the shine
    sl = bpy.data.lights.new('sun', 'SUN'); sl.energy = sun; sl.angle = math.radians(3.2); sl.color = (1, .955, .88); so = bpy.data.objects.new('sun', sl)
    a = math.radians(az); e = math.radians(46); d = np.array([math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e)]); d[1] = abs(d[1]); d[0] = -abs(d[0])
    from mathutils import Vector
    so.rotation_euler = Vector(d).to_track_quat('Z', 'Y').to_euler(); bpy.context.collection.objects.link(so)
    al = bpy.data.lights.new('win', 'AREA'); al.energy = 210; al.size = 3.2; ao = bpy.data.objects.new('win', al); ao.location = (1.2, 4.6, 4.2)
    ao.rotation_euler = (Vector(ao.location) - Vector((0, 0, 0))).to_track_quat('Z', 'Y').to_euler(); bpy.context.collection.objects.link(ao)
    cam = bpy.data.cameras.new('cam'); cam.lens = lens; cam.sensor_width = 36; co = bpy.data.objects.new('cam', cam); el = math.radians(elev)
    tg = Vector(target); co.location = tg + Vector((0, -math.cos(el) * dist, math.sin(el) * dist)); co.rotation_euler = (co.location - tg).to_track_quat('Z', 'Y').to_euler()
    cam.dof.use_dof = True; cam.dof.focus_distance = dist - .1; cam.dof.aperture_fstop = 4.0
    bpy.context.collection.objects.link(co); sc.camera = co
    defmat('surface', surface, rough=.62, var=0, bump=(.05, 60), spec=.35)
    me = bpy.data.meshes.new('floor'); me.from_pydata([(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [], [(0, 1, 2, 3)]); me.attributes.new('t', 'FLOAT', 'POINT')
    fo = bpy.data.objects.new('floor', me); me.materials.append(make_mat('surface')); bpy.context.collection.objects.link(fo)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def render(path, quality=82):
    r = bpy.context.scene.render; r.image_settings.file_format = 'PNG'; r.filepath = path; bpy.ops.render.render(write_still=True)
