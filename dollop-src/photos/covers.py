"""The see-through dishes on the collection, skill and place headings, with their own soft shadow.
python covers.py : reads clean-<id>.png for every heading and writes public/dollop/img/cut/<id>.webp, 640 wide."""
import json, os, re, numpy as np
from PIL import Image, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); P = os.environ.get('PHOTOS', '/tmp/photos') + '/'; APP = HERE + '/../../public/dollop/'
S = 640; PAD = 46  # the shadow needs room round the dish
used = lambda f, pat: re.findall(pat, open(APP + f).read())
NAMES = {*used('js/collections.js', r"cover: '([\w-]+)'"), *re.findall(r": '([\w-]+)'", re.search(r'const FACE = .*', open(APP + 'js/views/home.js').read())[0]), *(s['cover'] for s in json.load(open(HERE + '/../skills.json')).values())}
os.makedirs(APP + 'img/cut', exist_ok=True)
for f in os.listdir(APP + 'img/cut'):
    if f[:-5] not in NAMES: os.remove(APP + 'img/cut/' + f)
for n in sorted(NAMES):
    im = Image.open(f'{P}clean-{n}.png').convert('RGBA'); k = (S - 2 * PAD) / max(im.size); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    x = np.asarray(im).astype(np.float32) / 255; c = np.clip(x[:, :, :3] * 1.07, 0, 1); g = c.mean(2, keepdims=True); c = np.clip(g + (c - g) * 1.08, 0, 1)
    im = Image.fromarray((np.dstack([c, x[:, :, 3]]) * 255).astype(np.uint8)); at = ((S - im.width) // 2, (S - im.height) // 2); a = Image.new('L', (S, S)); a.paste(im.getchannel('A'), at)
    sh = np.zeros((S, S), np.float32)
    for dx, dy, blur, d in ((14, 20, 13, .26), (4, 6, 4, .2)): sh = 1 - (1 - sh) * (1 - d * np.asarray(a.transform((S, S), Image.AFFINE, (1, 0, -dx, 0, 1, -dy)).filter(ImageFilter.GaussianBlur(blur))) / 255)
    o = Image.fromarray(np.dstack([np.full((S, S), 30, np.uint8), np.full((S, S), 8, np.uint8), np.full((S, S), 20, np.uint8), (sh * 255).astype(np.uint8)])); o.alpha_composite(im, at)
    o.save(f'{APP}img/cut/{n}.webp', quality=82, alpha_quality=85, method=6)
print(len(NAMES), 'headings', sum(os.path.getsize(APP + 'img/cut/' + f) for f in os.listdir(APP + 'img/cut')) // 1024, 'KB')
