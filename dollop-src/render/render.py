"""Render the dishes.   python render.py --out DIR [--size 800x1000] [--samples 26] [--part 0/2] [--force] [id ...]
Needs Blender's Python module (pip install bpy). Writes a PNG per dish; pack.py turns them into the app's WebP files."""
import argparse, os, time, traceback, zlib
from dishes import D, cook
a = argparse.ArgumentParser(); a.add_argument('--out', required=True); a.add_argument('--size', default='800x1000'); a.add_argument('--samples', type=int, default=26); a.add_argument('--part', default='0/1'); a.add_argument('--force', action='store_true'); a.add_argument('ids', nargs='*'); a = a.parse_args()
w, h = map(int, a.size.split('x')); k, n = map(int, a.part.split('/')); os.makedirs(a.out, exist_ok=True)
for i, id in enumerate(a.ids or D):
    out = os.path.join(a.out, id + '.png')
    if i % n != k or (os.path.exists(out) and not a.force): continue
    t = time.time()
    try: q = cook(id, D[id], out, a.samples, w, h); print('##', id, q, round(time.time() - t, 1), flush=True)
    except Exception as e: print('!!', id, repr(e), traceback.format_exc().splitlines()[-3:], flush=True)
