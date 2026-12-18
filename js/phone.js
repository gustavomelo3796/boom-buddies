// Phone support: always play sideways, full screen where the phone allows it, and safe-area insets.
export const isTouch = () => matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

const app = document.getElementById('app');
let rotated = false;

// When a phone is held upright (or rotation lock is on), turn the whole app 90° so the game is always sideways.
export function applyRotation() {
  const need = isTouch() && innerHeight > innerWidth;
  rotated = need;
  document.documentElement.classList.toggle('rot', need);
  if (need) {
    Object.assign(app.style, { width: tall() + 'px', height: innerWidth + 'px', left: innerWidth + 'px', top: '0px' });
  } else {
    Object.assign(app.style, { width: '', height: '', left: '', top: '' });
  }
  const v = viewSize();
  // 1% of the app's width/height, used by the CSS instead of vw/vh (which follow the real screen).
  document.documentElement.style.setProperty('--vw', v.w / 100 + 'px');
  document.documentElement.style.setProperty('--vh', v.h / 100 + 'px');
  document.documentElement.classList.toggle('compact', v.h <= 520 && v.w > v.h);
  document.documentElement.classList.toggle('narrow', v.w < 640);
}
export const isRotated = () => rotated;

// Size of the app in its own (always landscape on phones) coordinates.
export function viewSize() {
  return rotated ? { w: tall(), h: innerWidth } : { w: innerWidth, h: innerHeight };
}
// Opened from an iPhone's Home Screen, the page is told a height without the status bar although it covers the whole screen:
// the difference showed as an empty strip. Use the real height there.
function tall() {
  const gap = isIOS() && isStandalone() ? screen.height - innerHeight : 0;
  return gap > 0 && gap <= 70 ? screen.height : innerHeight;
}

// Convert a finger movement on the screen into app coordinates.
export function toApp(dx, dy) { return rotated ? [dy, -dx] : [dx, dy]; }

// Safe-area insets (notch / home bar), in app coordinates.
const probe = document.createElement('div');
probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
document.body.appendChild(probe);
export function insets() {
  const cs = getComputedStyle(probe);
  const t = parseFloat(cs.paddingTop) || 0, r = parseFloat(cs.paddingRight) || 0, b = parseFloat(cs.paddingBottom) || 0, l = parseFloat(cs.paddingLeft) || 0;
  return rotated ? { top: l, right: t, bottom: r, left: b } : { top: t, right: r, bottom: b, left: l };
}

export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isStandalone = () => navigator.standalone === true || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;

// Android & others: go full screen and lock sideways on the first tap (browsers only allow it after a tap).
export function setupFullscreen() {
  if (!isTouch() || isStandalone()) return;
  const el = document.documentElement;
  const go = () => {
    if (document.fullscreenElement || !el.requestFullscreen) return;
    el.requestFullscreen({ navigationUI: 'hide' })
      .then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}))
      .catch(() => {});
  };
  addEventListener('pointerup', go);
}

// iPhone: websites cannot go full screen, so suggest "Add to Home Screen" (opens like an app, no Safari bars).
export function setupIosTip(tip, closeBtn) {
  if (!isIOS() || isStandalone()) return; // shown every time the link is opened in Safari
  tip.classList.remove('hidden');
  closeBtn.onclick = () => tip.classList.add('hidden');
}

addEventListener('resize', applyRotation);
addEventListener('orientationchange', () => setTimeout(applyRotation, 150));
applyRotation();
