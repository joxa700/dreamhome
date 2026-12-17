import { useSyncExternalStore } from 'react';

/*
 * A small list kept in localStorage, shared by every component that reads it
 * and kept in step across browser tabs (the "storage" event).
 * Used for Compare (max 3) and Recently viewed (last 10) — no login needed.
 */
export function createLocalList(key, { max }) {
  const listeners = new Set();
  let cache = null;

  const read = () => {
    if (cache) return cache;
    try {
      const parsed = JSON.parse(window.localStorage.getItem(key) ?? '[]');
      cache = Array.isArray(parsed) ? parsed.filter((x) => x && typeof x.id === 'string').slice(0, max) : [];
    } catch {
      cache = [];
    }
    return cache;
  };

  const write = (next) => {
    cache = next.slice(0, max);
    try {
      window.localStorage.setItem(key, JSON.stringify(cache));
    } catch {
      /* storage full or blocked — the in-memory list still works */
    }
    listeners.forEach((l) => l());
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (e) => {
      if (e.key !== key) return;
      cache = null;
      listeners.forEach((l) => l());
    });
  }

  const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };

  const EMPTY = [];
  return {
    max,
    get: read,
    set: write,
    has: (id) => read().some((x) => x.id === id),
    remove: (id) => write(read().filter((x) => x.id !== id)),
    clear: () => write([]),
    use: () => useSyncExternalStore(subscribe, read, () => EMPTY),
  };
}

/* ---- Compare: up to 3 listings, a small snapshot for the floating bar ---- */
export const COMPARE_MAX = 3;
export const compareList = createLocalList('dh_compare', { max: COMPARE_MAX });

const snapshot = (p) => ({ id: p.id, title: p.title ?? '', image: p.image ?? p.images?.[0]?.url ?? null });

/** Returns 'added' | 'removed' | 'full'. */
export function toggleCompare(property) {
  const list = compareList.get();
  if (list.some((x) => x.id === property.id)) {
    compareList.remove(property.id);
    return 'removed';
  }
  if (list.length >= COMPARE_MAX) return 'full';
  compareList.set([...list, snapshot(property)]);
  return 'added';
}

/* ---- Recently viewed: last 10 opened listings, newest first ---- */
export const RECENT_MAX = 10;
export const recentList = createLocalList('dh_recent', { max: RECENT_MAX });

export function pushRecent(property) {
  const rest = recentList.get().filter((x) => x.id !== property.id);
  recentList.set([{ ...snapshot(property), at: Date.now() }, ...rest]);
}
