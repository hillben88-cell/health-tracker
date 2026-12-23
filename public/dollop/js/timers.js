// Kitchen timers. They're kept as finishing times, so they stay right if the phone locks or the app is closed.
import { html, state, save } from './core.js';
import { clock, recipe } from './data.js';
import { icon, toast } from './ui.js';

let audio;
let ringing = null;
const wake = () => { audio ??= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state !== 'running') audio.resume(); };
function chime() {
  if (audio?.state !== 'running') return;
  const t = audio.currentTime + 0.02;
  [[659, 0], [880, 0.16], [1175, 0.32]].forEach(([hz, at]) => {
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = 'triangle';
    o.frequency.value = hz;
    g.gain.setValueAtTime(0.0001, t + at);
    g.gain.exponentialRampToValueAtTime(0.5, t + at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.7);
    o.connect(g).connect(audio.destination);
    o.start(t + at);
    o.stop(t + at + 0.75);
  });
}
const left = (t) => (t.end ? Math.max(0, (t.end - Date.now()) / 1000) : t.left);

export function startTimer(recipeId, step, { s, label, range }) {
  try { wake(); } catch { /* no sound on this device: the timer still shows */ }
  const same = state.timers.find((t) => t.recipeId === recipeId && t.step === step && t.label === label && !t.rung);
  if (same) return toast(`That ${label} timer is already going`);
  state.timers.push({ id: `${Date.now()}`, recipeId, step, label, range, total: s, end: Date.now() + s * 1000 });
  save();
  draw();
}
function remove(id) {
  state.timers = state.timers.filter((t) => t.id !== id);
  save();
  if (!state.timers.some((t) => t.rung)) { clearInterval(ringing); ringing = null; }
  draw();
}
export const clearTimers = (recipeId) => { for (const t of state.timers.filter((x) => x.recipeId === recipeId)) remove(t.id); };

const dock = () => document.getElementById('dock');
function draw() {
  dock().innerHTML = String(html`${state.timers.map((t) => html`<div class="timer ${t.rung ? 'rung' : ''}" data-timer="${t.id}"><a href="#/cook/${t.recipeId}?step=${t.step + 1}"><b class="time"></b><span class="what">${t.rung ? (t.range ? 'Have a look now' : 'Time’s up') : `Step ${t.step + 1}`} · ${recipe(t.recipeId)?.title ?? ''}</span></a>${t.rung ? '' : html`<button data-t="more">+1 min</button><button data-t="hold" aria-label="${t.end ? 'Pause timer' : 'Carry on'}">${icon(t.end ? 'pause' : 'play')}</button>`}<button data-t="stop" aria-label="${t.rung ? 'Dismiss' : 'Cancel timer'}">${t.rung ? 'OK' : icon('close')}</button><i></i></div>`)}`);
  document.documentElement.classList.toggle('has-dock', state.timers.length > 0);
  tick();
}
function tick() {
  let rang = false;
  for (const t of state.timers) {
    const s = left(t);
    if (!t.rung && s <= 0) { t.rung = true; rang = true; }
    const el = dock().querySelector(`[data-timer="${t.id}"]`);
    if (!el) continue;
    el.querySelector('.time').textContent = t.rung ? '0:00' : clock(Math.ceil(s));
    el.querySelector('i').style.transform = `scaleX(${1 - s / t.total})`;
  }
  if (rang) {
    save();
    draw();
    navigator.vibrate?.([300, 150, 300, 150, 300]);
    chime();
    let n = 0;
    clearInterval(ringing);
    ringing = setInterval(() => { if (++n > 14) clearInterval(ringing); else { chime(); navigator.vibrate?.([300, 150, 300]); } }, 2200);
  }
}
export function initTimers() {
  // Forget anything that finished more than two hours ago.
  state.timers = state.timers.filter((t) => recipe(t.recipeId) && (!t.end || t.end > Date.now() - 72e5));
  draw();
  setInterval(() => state.timers.length && tick(), 250);
  dock().addEventListener('click', (e) => {
    const b = e.target.closest('[data-t]');
    if (!b) return;
    e.preventDefault();
    const t = state.timers.find((x) => x.id === b.closest('.timer').dataset.timer);
    if (!t) return;
    if (b.dataset.t === 'stop') return remove(t.id);
    if (b.dataset.t === 'more') { if (t.end) t.end += 6e4; else t.left += 60; t.total += 60; }
    if (b.dataset.t === 'hold') { if (t.end) { t.left = left(t); t.end = 0; } else { t.end = Date.now() + t.left * 1000; } }
    try { wake(); } catch { /* as above */ }
    save();
    draw();
  });
}
