// Photos of your own recipes, kept on this device. They're too big for the ordinary saved list.
import { state, save } from './core.js';
import { recipe } from './data.js';
import { MARK, RED } from './logo.js';

const urls = new Map(); // id → something an <img> can show
const db = () => new Promise((yes, no) => {
  const q = indexedDB.open('dollop', 1);
  q.onupgradeneeded = () => q.result.createObjectStore('photos');
  q.onsuccess = () => yes(q.result);
  q.onerror = () => no(q.error);
});
const run = async (mode, fn) => {
  const d = await db();
  try { return await new Promise((yes, no) => { const t = d.transaction('photos', mode); const q = fn(t.objectStore('photos')); t.oncomplete = () => yes(q?.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); }
};
const show = (id, data) => {
  const old = urls.get(id);
  const [head, body] = data.split(',');
  const bytes = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  urls.set(id, URL.createObjectURL(new Blob([bytes], { type: /:(.*?);/.exec(head)[1] })));
  if (old) setTimeout(() => URL.revokeObjectURL(old), 5000);
};
export async function loadPhotos() {
  try {
    const [keys, all] = await Promise.all([run('readonly', (s) => s.getAllKeys()), run('readonly', (s) => s.getAll())]);
    keys.forEach((k, i) => { try { show(k, all[i]); } catch { /* a photo that didn't save properly */ } });
  } catch { /* private browsing: no photos, everything else still works */ }
}
export const hasPhoto = (id) => urls.has(id);
export const getPhoto = (id) => run('readonly', (s) => s.get(id));
/** `at` is which version it is, so other devices know when they need a newer one. */
export async function setPhoto(id, data, at) { await run('readwrite', (s) => s.put(data, id)); show(id, data); state.photoAt[id] = at; save(); }
export async function dropPhoto(id) { urls.delete(id); delete state.photoAt[id]; save(); try { await run('readwrite', (s) => s.delete(id)); } catch { /* nothing there */ } }

/** A phone photo is several MB and any shape. This makes it the size and shape of the others. */
export async function shrink(file) {
  const src = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((yes, no) => { img.onload = yes; img.onerror = no; img.src = src; });
    const c = document.createElement('canvas');
    [c.width, c.height] = [800, 1000];
    const k = Math.max(800 / img.naturalWidth, 1000 / img.naturalHeight);
    const [w, h] = [img.naturalWidth * k, img.naturalHeight * k];
    c.getContext('2d').drawImage(img, (800 - w) / 2, (1000 - h) / 2, w, h);
    for (const q of [0.82, 0.7, 0.55]) { const d = c.toDataURL('image/jpeg', q); if (d.length < 260000 || q === 0.55) return d; }
  } finally { URL.revokeObjectURL(src); }
}

/** No photo yet: a clean plate with a dollop on it. */
const PLATE = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500"><ellipse cx="206" cy="262" rx="150" ry="146" fill="#000" opacity=".12"/><circle cx="200" cy="246" r="146" fill="#fff"/><circle cx="200" cy="246" r="108" fill="#f3f3f5"/><path fill="' + RED + '" fill-rule="evenodd" transform="translate(121 166) scale(.32)" d="' + MARK + '"/></svg>');
/** The see-through dish for a heading. Made by dollop-src/photos/covers.py from the real photos. */
export const dish = (id) => `img/cut/${id}.webp`;
export const thumb = (id) => (recipe(id)?.mine ? urls.get(id) ?? PLATE : `img/thumb/${id}.webp`);
export const full = (id) => (recipe(id)?.mine ? urls.get(id) ?? PLATE : `img/full/${id}.webp`);
