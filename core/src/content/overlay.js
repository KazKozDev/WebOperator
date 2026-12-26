/* global innerWidth, innerHeight, document */
// Loaded by the content script and on demand by the service worker in the same isolated world.
(() => {
  const key = Symbol.for('weboperator.virtualCursor');
  if (!globalThis[key]) {
    let host;
    let ring;
    let x;
    let y;
    let hideTimer;
    globalThis[key] = () => ({
      x: x ?? Math.floor(innerWidth / 2), y: y ?? Math.floor(innerHeight / 2),
      width: innerWidth, height: innerHeight,
    });
    globalThis[Symbol.for('weboperator.cursorPaint')] = (point, pressed = false) => {
      if (!Number.isFinite(point.x) || !Number.isFinite(point.y) ||
          point.x < 0 || point.x >= innerWidth || point.y < 0 || point.y >= innerHeight) return false;
      if (!host) {
        host = document.createElement('span');
        host.setAttribute('aria-hidden', 'true');
        host.style.cssText = 'all:initial!important;display:block!important;position:fixed!important;inset:0 auto auto 0!important;width:0!important;height:0!important;pointer-events:none!important;z-index:2147483647!important;';
        const root = host.attachShadow({ mode: 'closed' });
        const ns = 'http://www.w3.org/2000/svg';
        const arrow = document.createElement('i');
        arrow.style.cssText = 'display:block;position:absolute;left:-10px;top:-10px;width:20px;height:20px;border-radius:50%;background:#9aa0aacc;border:1px solid #ffffffaa;box-shadow:0 1px 4px #0006;pointer-events:none';
        ring = document.createElement('i');
        ring.style.cssText = 'position:absolute;left:-15px;top:-15px;width:30px;height:30px;border-radius:50%;border:3px solid #9aa0aacc;opacity:0;pointer-events:none';
        root.append(ring, arrow);
        host.id = '__weboperator_cursor__';
      }
      x = point.x;
      y = point.y;
      host.style.setProperty('transform', `translate(${x}px,${y}px)`, 'important');
      const parent = document.querySelector('dialog:modal') ?? document.fullscreenElement ?? document.documentElement;
      if (host.parentNode !== parent) parent.append(host);
      host.style.setProperty('opacity', '1', 'important');
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => host.remove(), 1200);
      if (pressed) ring.animate([{ opacity: 1, transform: 'scale(.35)' }, { opacity: 0, transform: 'scale(1.4)' }], 380);
      return true;
    };
  }
  return globalThis[key]();
})();
