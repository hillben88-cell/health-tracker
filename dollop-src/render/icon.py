"""The app icon: one dollop of butter on cobalt.   python icon.py OUT.png [size] [samples] [lens]
A smaller lens number leaves more room round the edge, which Android needs for its shaped icons."""
import sys
from kit import *

def dollop(ns=640, na=240):
    """A spoonful dropped from a height: a low, soft mound that sweeps up into a peak with a curled tip."""
    s = np.linspace(0, 1, ns); a = np.linspace(0, TAU, na, endpoint=False)
    # radius along the spine: rounded foot, full shoulder, then a hollow sweep to a fine tip
    r = np.interp(s, [0, .02, .06, .12, .20, .30, .40, .52, .66, .80, .92, 1], [.80, .97, 1.08, 1.10, 1.03, .86, .66, .46, .30, .19, .125, .10])
    k = np.hanning(61); k /= k.sum(); r = np.convolve(np.pad(r, 30, 'edge'), k, 'valid')
    e = np.clip((1 - s) / .05, 0, 1); r *= np.sqrt(np.clip(1 - (1 - e) ** 2, 0, 1)) + 1e-3                # round off the very end
    bend = np.radians(150) * np.clip((s - .42) / .58, 0, 1) ** 1.9                                 # the spine leans, then curls right over
    step = 1.95 / ns; x = np.cumsum(np.sin(bend)) * step; z = np.cumsum(np.cos(bend)) * step
    lobes = 1 + (.075 * np.cos(3 * a[None] - 5.2 * s[:, None] + .6) + .03 * np.cos(2 * a[None] + 1.1)) * np.clip(1.15 - s[:, None], 0, 1)
    R = r[:, None] * lobes; u = R * np.cos(a)[None]; v = R * np.sin(a)[None]
    X = x[:, None] + u * np.cos(bend)[:, None]; Z = z[:, None] - u * np.sin(bend)[:, None]
    V = np.stack([X.ravel() - .12, v.ravel(), np.maximum(Z, 0).ravel()], 1)
    return part(V, grid_faces(ns, na, wrap_v=True)[:, ::-1], mat='icon_butter')

if __name__ == '__main__':
    out = sys.argv[1]; n = int(sys.argv[2]) if len(sys.argv) > 2 else 1024; q = int(sys.argv[3]) if len(sys.argv) > 3 else 64; mm = float(sys.argv[4]) if len(sys.argv) > 4 else 118
    reset(); defmat('icon_butter', 'ffd640', rough=.24, coat=.5, sss=.1, var=0)
    pl = Plate(seed=1); pl.add(dollop()); pl.build(); studio('2038e0', n, n, q, elev=36, dist=9.5, lens=mm, target=(.03, 0, .47), sun=3.2)
    fill = bpy.data.lights.new('fill', 'AREA'); fill.energy = 240; fill.size = 5; fo = bpy.data.objects.new('fill', fill); fo.location = (-2.5, -5, 4)
    from mathutils import Vector
    fo.rotation_euler = (Vector(fo.location) - Vector((0, 0, .5))).to_track_quat('Z', 'Y').to_euler(); bpy.context.collection.objects.link(fo)
    render(out)
