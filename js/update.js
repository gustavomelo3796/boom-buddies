// Keeps the game up to date. Phones keep old files for a while, and an app opened from the Home Screen can sleep for days.
export const VERSION = +(document.querySelector('meta[name=version]')?.content || 0);

/** Looks for a newer version when the game opens or comes back to the screen, and loads it. idle(): true when nobody is in a room. */
export function setupUpdates(idle, onUpdate) {
  let last = 0;
  async function check() {
    if (document.hidden || !idle() || Date.now() - last < 5000) return;
    last = Date.now();
    try {
      const { v } = await (await fetch('version.json?t=' + last, { cache: 'no-store' })).json();
      if (!(v > VERSION) || sessionStorage.getItem('bb-tried') === String(v) || !idle()) return;
      const page = await fetch(location.href.split('#')[0], { cache: 'reload' }); // replaces the kept copy of the page; it names the new files
      if (!page.ok || !(await page.text()).includes(`name="version" content="${v}"`) || !idle()) return; // not everywhere yet: next time
      sessionStorage.setItem('bb-tried', v); onUpdate(); location.reload();
    } catch { /* offline: play with what we have */ }
  }
  check(); setInterval(check, 60000);
  document.addEventListener('visibilitychange', check); addEventListener('pageshow', check);
}
