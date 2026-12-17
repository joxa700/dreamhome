/*
 * Render quality of the 3D tour. Pure data, no three.js: the tour page reads
 * it too. "high" is the desktop default, "medium" the phone / tablet one;
 * a manual choice is remembered in localStorage.
 */

export const QUALITY = {
  high: { tex: 1024, sky: '4k', shadowMap: 2048, shadowRadius: 4, ao: true, bloom: true, dpr: 1.5, anisotropy: 8 },
  medium: { tex: 512, sky: '2k', shadowMap: 1024, shadowRadius: 2, ao: false, bloom: false, dpr: 1.25, anisotropy: 4 },
};

const KEY = 'dh_tour_quality';

export function autoQuality() {
  if (typeof window === 'undefined') return 'high';
  const coarse = window.matchMedia?.('(pointer: coarse)').matches;
  const small = Math.min(window.screen?.width ?? 1920, window.screen?.height ?? 1080) < 600;
  const weak = (navigator.deviceMemory ?? 8) < 4 || (navigator.hardwareConcurrency ?? 8) < 4;
  return coarse || small || weak ? 'medium' : 'high';
}

/** The visitor's own choice, if any. */
export function savedQuality() {
  try {
    const saved = localStorage.getItem(KEY);
    return saved && QUALITY[saved] ? saved : null;
  } catch {
    return null; // private mode
  }
}

export const initialQuality = () => savedQuality() ?? autoQuality();

export function saveQuality(q) {
  try {
    localStorage.setItem(KEY, q);
  } catch {
    // ignore
  }
}
