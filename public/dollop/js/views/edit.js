// Add a recipe of your own, or change one: paste it, give a link, or type it in.
import { html, raw, state, save, plural } from '../core.js';
import { recipe, COURSE } from '../data.js';
import { parseRecipe, parseIngredients, parseMethod } from '../parse.js';
import { keep, bin, newId } from '../mine.js';
import { setPhoto, dropPhoto, hasPhoto, shrink } from '../photos.js';
import { icon, stepper, toast, thumb, greenHead, GREEN_PAGE } from '../ui.js';

const FACTS = ['Energy', 'Protein', 'Carbs', 'Fat', 'Fibre']; // as stored; on the form the energy comes last
const BLANK = { title: '', about: '', serves: 4, prep: 0, cook: 0, course: 'main', ingredients: '', method: '', tip: '', n: null, from: '' };
const URLISH = /^\s*(https?:\/\/\S+)\s*$/i;

export default function edit(params, id) {
  const old = id && state.mine[id];
  if (id && !old) return { title: 'Not found', go: '#/saved?show=mine' };
  // What's half typed survives the phone closing the app.
  const f = !id && state.draft ? { ...BLANK, ...state.draft } : { ...BLANK, ...old };
  let photo = null; // a new one, waiting to be saved
  let cut = false; // the old one is being taken off
  let filled = Boolean(id || f.title || f.ingredients || f.method);

  const num = (name, label, unit, v) => html`<label class="line-in"><span>${label}</span><span class="val"><input type="text" inputmode="numeric" pattern="[0-9]*" name="${name}" value="${v || ''}" placeholder="0" maxlength="4" autocomplete="off" />${unit}</span></label>`;
  const picture = () => { const has = photo || (!cut && id && hasPhoto(id)); return html`<div class="photo ${has ? 'got' : ''}">${has ? html`<img src="${photo ?? thumb(id)}" alt="Your photo" />` : ''}<label class="btn ${has ? '' : 'line'}">${icon('camera')} ${has ? 'Change' : 'Add a photo'}<input type="file" accept="image/*" data-photo /></label>${has ? html`<button type="button" class="round" data-nophoto aria-label="Take the photo off">${icon('bin')}</button>` : ''}</div>`; };
  const form = () => html`<form class="write" novalidate>
      <div data-picture>${picture()}</div>
      <label class="line-in"><span>What’s it called?</span><input type="text" name="title" value="${f.title}" maxlength="90" autocomplete="off" enterkeyhint="next" /></label>
      <label class="line-in"><span>A line about it <i>optional</i></span><textarea name="about" rows="2" maxlength="400">${f.about}</textarea></label>
      <div class="serves"><span>Serves</span><span data-n>${stepper(f.serves, 'servings')}</span></div>
      <div class="pair">${num('prep', 'Prep', 'min', f.prep)}${num('cook', 'Cook', 'min', f.cook)}</div>
      <p class="note">Leave the times blank and Dollop works them out from the method.</p>
      <div class="pills" role="group" aria-label="What kind of thing is it?">${Object.entries(COURSE).map(([k, v]) => html`<button type="button" class="pill" data-course="${k}" aria-pressed="${k === f.course ? 'true' : 'false'}">${{ main: 'Main', snack: 'Bite or side', sweet: 'Sweet' }[k] ?? v}</button>`)}</div>
      <label class="line-in"><span>Ingredients <i>one on each line</i></span><textarea name="ingredients" rows="8" placeholder="400g chicken thighs, sliced&#10;2 onions, chopped&#10;1 tbsp olive oil" autocapitalize="off">${f.ingredients}</textarea></label>
      <label class="line-in"><span>Method <i>a new line for each step</i></span><textarea name="method" rows="10" placeholder="Brown the chicken for 8 minutes.&#10;Add the onions and cook until soft.">${f.method}</textarea></label>
      <label class="line-in"><span>Tips <i>optional</i></span><textarea name="tip" rows="2">${f.tip}</textarea></label>
      <details class="more-facts" ${f.n ? raw('open') : ''}><summary>Nutrition for one serving <i>optional</i></summary><div class="facts-in">${[1, 2, 3, 4, 0].map((i) => (!i && state.settings.hideCalories ? html`<input type="hidden" name="n0" value="${f.n?.[0] || ''}" />` : num(`n${i}`, FACTS[i], i ? 'g' : 'kcal', f.n?.[i])))}</div></details>
      <p class="err" role="alert" data-err></p>
      <button class="btn butter big wide-btn">Save recipe</button>
      ${id ? html`<button type="button" class="btn line wide-btn" data-delete>${icon('bin')} Delete this recipe</button>` : html`<button type="button" class="btn line wide-btn" data-clear>Start again</button>`}</form>`;
  const start = () => html`<form class="paste"><label class="line-in"><span>Paste a recipe, or a link to one</span><textarea name="paste" rows="7" placeholder="Copy the whole thing. Dollop finds the ingredients, the method and the timings."></textarea></label><p class="err" role="alert" data-err></p><button class="btn butter big wide-btn">Sort it out for me</button></form>
      <p class="note scan"><b>Got it on paper?</b> Tap the box above, then choose Scan Text (you may need to tap Paste or AutoFill first) and point your camera at the page.</p>
      <button class="btn line wide-btn" data-type>${icon('pen')} Type it in yourself</button>`;

  return {
    tab: 'saved',
    title: id ? 'Edit recipe' : 'Add a recipe',
    ...GREEN_PAGE,
    body: html`${greenHead(id ? 'Edit recipe' : 'Add a recipe', id ? '' : 'Paste it, link to it or type it in. It’ll scale, plan, shop and cook like all the rest.')}<div class="edit"><div data-body>${filled ? form() : start()}</div></div>`,
    mount(el, go) {
      const box = el.querySelector('[data-body]');
      const err = (t) => { const e = box.querySelector('[data-err]'); e.textContent = t; if (t) e.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
      const grow = (t) => { t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 4}px`; };
      const open = () => { box.innerHTML = String(form()); box.querySelectorAll('textarea').forEach(grow); scrollTo({ top: 0 }); };
      if (filled) box.querySelectorAll('textarea').forEach(grow);
      const read = () => {
        const w = box.querySelector('.write');
        if (!w) return;
        for (const k of ['title', 'about', 'ingredients', 'method', 'tip']) f[k] = w.elements[k].value;
        const whole = (k) => Math.min(9999, parseInt(w.elements[k].value, 10) || 0);
        f.prep = whole('prep');
        f.cook = whole('cook');
        f.n = FACTS.map((_, i) => whole(`n${i}`));
        if (!f.n.some(Boolean)) f.n = null;
        if (!id) { state.draft = { ...f }; save(); }
      };
      const fill = (got) => {
        const n = parseIngredients(got.ingredients).length;
        const m = parseMethod(got.method).length;
        Object.assign(f, Object.fromEntries(Object.entries(got).filter(([, v]) => v)));
        filled = true;
        open();
        read();
        toast(n && m ? `Found ${plural(n, 'ingredient')} and ${plural(m, 'step')}. Give it a quick check.` : n ? 'Found the ingredients but no method. Can you add it?' : m ? 'Found the method but no ingredients. Can you add them?' : 'Couldn’t make sense of all of that. Can you tidy it up?');
      };
      const fetchLink = async (url, button) => {
        const was = button.textContent;
        button.disabled = true;
        button.textContent = 'Reading it…';
        try {
          const res = await fetch(`api/import?url=${encodeURIComponent(url)}`);
          const got = await res.json();
          if (!res.ok || !got.recipe) throw new Error(got.why ?? '');
          fill({ ...got.recipe, from: url });
        } catch (e) {
          err(!navigator.onLine ? 'You’re offline. Links need a signal, but pasting the recipe itself works anywhere.' : e.message === 'none' ? 'That page doesn’t say where the recipe is. Open it, copy the recipe itself and paste that in here.' : 'That site wouldn’t let Dollop read it. Open the page, copy the recipe itself and paste that in here.');
          button.disabled = false;
          button.textContent = was;
        }
      };
      el.addEventListener('submit', async (e) => {
        e.preventDefault();
        err('');
        if (e.target.matches('.paste')) {
          const text = e.target.elements.paste.value;
          if (!text.trim()) return err('Paste something in first.');
          const link = URLISH.exec(text);
          if (link) return fetchLink(link[1], e.target.querySelector('button'));
          const got = parseRecipe(text);
          return fill(got.ingredients || got.method ? got : { ...got, title: '', about: '', method: text });
        }
        read();
        if (!f.title.trim()) return err('Give it a name first.');
        if (!parseIngredients(f.ingredients).length) return err('Add at least one ingredient.');
        if (!parseMethod(f.method).length) return err('Add at least one step to the method.');
        const at = id ?? newId();
        const taken = Date.now();
        try {
          if (photo) await setPhoto(at, photo, taken);
          else if (cut) await dropPhoto(at);
        } catch { photo = null; toast('The photo wouldn’t save, but the recipe has.'); }
        const { title, about, serves, prep, cook, course, ingredients, method, tip, n, from } = f;
        keep(at, { title: title.trim(), about: about.trim(), serves, prep, cook, course, ingredients: ingredients.trim(), method: method.trim(), tip: tip.trim(), n, from, photo: photo ? taken : cut ? 0 : old?.photo ?? 0 });
        if (!id) { state.draft = null; save(); }
        go.replace(`#/r/${at}`);
        go.refresh();
        scrollTo({ top: 0 });
        toast(id ? 'Changes saved' : 'It’s in the book');
      });
      el.addEventListener('input', (e) => { if (e.target.matches('textarea')) grow(e.target); if (e.target.closest('.write') && !e.target.matches('[type="file"]')) read(); });
      el.addEventListener('change', async (e) => {
        if (!e.target.matches('[data-photo]') || !e.target.files[0]) return;
        try { photo = await shrink(e.target.files[0]); cut = false; box.querySelector('[data-picture]').innerHTML = String(picture()); } catch { toast('That photo wouldn’t open. Try another one.'); }
      });
      el.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        const d = b.dataset;
        if ('type' in d) { filled = true; open(); box.querySelector('[name="title"]').focus(); }
        else if (d.step) { f.serves = Math.min(24, Math.max(1, f.serves + Number(d.step))); box.querySelector('[data-n]').innerHTML = String(stepper(f.serves, 'servings')); read(); }
        else if (d.course) { f.course = d.course; box.querySelectorAll('[data-course]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); read(); }
        else if ('nophoto' in d) { photo = null; cut = true; box.querySelector('[data-picture]').innerHTML = String(picture()); }
        else if ('clear' in d) { const was = state.draft; state.draft = null; save(); Object.assign(f, BLANK); photo = null; filled = false; box.innerHTML = String(start()); scrollTo({ top: 0 }); toast('Cleared', 'Undo', () => { state.draft = was; save(); Object.assign(f, was); filled = true; open(); }); }
        else if ('delete' in d) { const name = recipe(id)?.title ?? 'Recipe'; const undo = bin(id); go.replace('#/saved?show=mine'); go.refresh(); toast(`${name} deleted`, 'Undo', () => { undo(); go.refresh(); }); }
      });
    },
  };
}
