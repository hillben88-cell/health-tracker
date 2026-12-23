"""Turn the rendered PNGs into the app's pictures.   python pack.py RENDERS_DIR
Needs Pillow. For each PNG it writes public/dollop/img/full/<id>.webp and img/thumb/<id>.webp, and records the
colour along the picture's top and bottom edges in dollop-src/images.json, which the app uses to blend the page into it."""
import json, os, sys
import statistics as st
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
SRC = os.path.abspath(os.path.join(os.path.dirname(__file__), '..')); IMG = os.path.join(SRC, '..', 'public', 'dollop', 'img'); FULL, THUMB = (os.path.join(IMG, d) for d in ('full', 'thumb'))

def edge(im, y0, y1):
    px = list(im.crop((0, y0, im.width, y1)).resize((40, 3), Image.BOX).getdata()); return '#%02x%02x%02x' % tuple(round(st.median(p[k] for p in px)) for k in range(3))
def one(path):
    id = os.path.basename(path)[:-4]; im = Image.open(path).convert('RGB'); im.save(os.path.join(FULL, id + '.webp'), quality=82, method=6)
    im.resize((400, 500), Image.LANCZOS).save(os.path.join(THUMB, id + '.webp'), quality=76, method=6); return id, [edge(im, 0, 24), edge(im, im.height - 24, im.height)]

if __name__ == '__main__':
    d = sys.argv[1]; [os.makedirs(p, exist_ok=True) for p in (FULL, THUMB)]; out = os.path.join(SRC, 'images.json'); known = json.load(open(out)) if os.path.exists(out) else {}
    with ProcessPoolExecutor(3) as ex: known.update(ex.map(one, sorted(os.path.join(d, f) for f in os.listdir(d) if f.endswith('.png'))))
    json.dump(dict(sorted(known.items())), open(out, 'w'), indent=0); print(len(known), 'pictures;', *(f'{os.path.basename(p)} {sum(os.path.getsize(os.path.join(p, f)) for f in os.listdir(p)) // 1024} KB' for p in (FULL, THUMB)))
