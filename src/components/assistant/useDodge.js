import { useEffect } from 'react';

const CONTROLS = 'a[href], button, input, select, textarea, summary, [role="button"], [role="radio"], [role="switch"]';
const TALL = 96; // taller than this it is a card or a photo: a covered corner does not block it
const GAP = 6; // air between a floating button and a control
const STEP = 8;
const TOP = 104; // stay below the navbar

/** Controls on screen (as boxes) that one of the floating buttons could meet on its way up. */
function obstacles(buttons, left, right) {
  const boxes = [];
  for (const el of document.querySelectorAll(CONTROLS)) {
    if (buttons.some((b) => b.contains(el))) continue;
    if (el.offsetHeight > TALL) continue;
    // when nothing is free, a text link gives way before a button or a field
    const weight = el.matches('a:not(.btn)') ? 1 : 20;
    // a wrapped link has a box per line, and a clamped one hides some of them
    for (const { left: l, right: r, top, bottom } of el.getClientRects()) {
      if (r <= left || l >= right || bottom <= 0 || top >= window.innerHeight || r === l || bottom === top) continue;
      // hidden behind something, or cut off by a scrolling box?
      const x = (Math.max(l, left) + Math.min(r, right)) / 2;
      const y = (Math.max(top, 1) + Math.min(bottom, window.innerHeight - 1)) / 2;
      if (document.elementsFromPoint(x, y).some((hit) => el.contains(hit))) boxes.push({ left: l, right: r, top, bottom, weight });
    }
  }
  return boxes;
}

const overlap = (a, b) =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

/** How far up the floating buttons must go to leave every control free. 0 = their own corner is fine. */
function findLift() {
  const buttons = [...document.querySelectorAll('[data-floating]')];
  if (!buttons.length) return 0;
  // offsetTop ignores transforms: where the buttons stand without the lift, even in the middle of a move
  const homes = buttons.map((b) => {
    const { left, right } = b.getBoundingClientRect();
    return { left: left - GAP, right: right + GAP, top: b.offsetTop - GAP, bottom: b.offsetTop + b.offsetHeight + GAP };
  });
  const boxes = obstacles(buttons, Math.min(...homes.map((h) => h.left)), Math.max(...homes.map((h) => h.right)));
  const room = Math.min(...homes.map((h) => h.top)) - TOP;
  let best = { lift: 0, covered: Infinity };
  for (let lift = 0; lift <= Math.max(room, 0); lift += STEP) {
    let covered = 0;
    for (const h of homes) {
      const at = { left: h.left, right: h.right, top: h.top - lift, bottom: h.bottom - lift };
      for (const box of boxes) covered += overlap(at, box) * box.weight;
    }
    if (!covered) return lift;
    if (covered < best.covered) best = { lift, covered };
  }
  return best.lift; // no free spot: the one that covers the least
}

/**
 * The floating buttons (marked data-floating: the assistant, the Interior
 * cart) never rest on a control of the page. Once scrolling stops or the page
 * changes, they slide up to the nearest free spot, together, through
 * --dh-dodge on <html>; back in their corner as soon as it is free.
 */
export function useDodge(active) {
  useEffect(() => {
    if (!active) return undefined;
    const root = document.documentElement;
    let timer = 0;
    const update = () => {
      const lift = findLift();
      if (lift) root.style.setProperty('--dh-dodge', `${-lift}px`);
      else root.style.removeProperty('--dh-dodge');
    };
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        update();
        timer = setTimeout(update, 800); // cards that rise into view have settled by now
      }, 140);
    };
    // the corner itself moves when the compare bar opens
    const moved = (e) => e.propertyName === 'bottom' && e.target.dataset?.floating != null && soon();

    soon();
    const nodes = new MutationObserver(soon);
    nodes.observe(document.body, { childList: true, subtree: true });
    const size = new ResizeObserver(soon);
    size.observe(document.body);
    window.addEventListener('scroll', soon, { passive: true, capture: true });
    window.addEventListener('resize', soon);
    document.addEventListener('transitionend', moved);
    return () => {
      clearTimeout(timer);
      nodes.disconnect();
      size.disconnect();
      window.removeEventListener('scroll', soon, { capture: true });
      window.removeEventListener('resize', soon);
      document.removeEventListener('transitionend', moved);
      root.style.removeProperty('--dh-dodge');
    };
  }, [active]);
}
