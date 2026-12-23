// Keeps the screen lit while there's a method to follow, so nobody has to unlock a phone with floury hands.
let wanted = false;
let lock = null;
let asking = false;

const letGo = () => { lock?.release().catch(() => {}); lock = null; };
async function ask() {
  if (!wanted || asking || (lock && !lock.released) || document.visibilityState !== 'visible' || !navigator.wakeLock) return;
  asking = true;
  try { lock = await navigator.wakeLock.request('screen'); } catch { lock = null; } // refused: the next tap asks again
  asking = false;
  if (!wanted) letGo(); // they left while we were asking
}
// The phone takes it back whenever the app is hidden, and Safari only says yes once the screen has been touched.
for (const e of ['visibilitychange', 'click', 'touchend', 'keydown']) document.addEventListener(e, ask);

/** Keep the screen on, or let it sleep as normal again. */
export function awake(on) {
  wanted = on;
  if (on) ask(); else letGo();
}
