import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

/*
 * DREAMHOME Interior cart. Lives in localStorage (dh_cart), so it survives
 * a reload. Each line keeps a snapshot of what the visitor saw — names,
 * thumbnail, variant, the unit price — for the cart panel; the server never
 * trusts it: send-lead reads every price again from furniture_products.
 *
 * line: { key, product_id, variant: { hex, name_uz, name_ru, name_en } | null,
 *         qty (1–10), price, name_uz, name_ru, name_en, thumbnail_url, zone }
 * bundle line: { key, bundle_id, qty, price, list_price, discount_percent,
 *         name_uz, name_ru, name_en, items: [{ product_id, qty, price,
 *         name_uz, name_ru, name_en, thumbnail_url }] } — `price` is one
 *         bundle after its discount, for display only like everything here.
 */

const STORAGE_KEY = 'dh_cart';
export const QTY_MAX = 10;
export const LINES_MAX = 20;
export const BUNDLES_MAX = 5;

const CartContext = createContext(null);

const lineKey = (productId, hex) => `${productId}|${hex ? hex.toLowerCase() : ''}`;
const bundleKey = (id) => `bundle|${id}`;
const isBundle = (l) => typeof l.bundle_id === 'string';
/** Room for one more line of this kind? */
const hasRoom = (list, bundle) => list.filter((l) => isBundle(l) === bundle).length < (bundle ? BUNDLES_MAX : LINES_MAX);
/** Pieces of furniture in a line. */
const pieces = (l) => l.qty * (isBundle(l) ? l.items.reduce((n, i) => n + i.qty, 0) : 1);
const clampQty = (n) => Math.min(QTY_MAX, Math.max(1, Math.round(Number(n) || 1)));

const names = (x) => ({ name_uz: x.name_uz, name_ru: x.name_ru, name_en: x.name_en });
const productLine = (p, variant, qty) => ({
  key: lineKey(p.id, variant?.hex),
  product_id: p.id,
  variant: variant ? { hex: variant.hex, ...names(variant) } : null,
  qty: clampQty(qty),
  price: p.price_uzs,
  ...names(p),
  thumbnail_url: p.thumbnail_url,
  zone: p.zone,
});
const bundleLine = (b) => ({
  key: bundleKey(b.id),
  bundle_id: b.id,
  qty: 1,
  price: b.price,
  list_price: b.list_price,
  discount_percent: b.discount_percent,
  ...names(b),
  items: b.items.map(({ product: p, qty }) => ({ product_id: p.id, qty, price: p.price_uzs, ...names(p), thumbnail_url: p.thumbnail_url })),
});

function read() {
  try {
    const list = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    if (!Array.isArray(list)) return [];
    return list
      .filter((l) => l && Number(l.price) > 0 && (isBundle(l) ? Array.isArray(l.items) : typeof l.product_id === 'string'))
      .map((l) => ({ ...l, key: isBundle(l) ? bundleKey(l.bundle_id) : lineKey(l.product_id, l.variant?.hex), qty: clampQty(l.qty) }))
      .slice(0, LINES_MAX + BUNDLES_MAX);
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [lines, setLines] = useState(read);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      /* storage full or blocked — the in-memory cart still works */
    }
  }, [lines]);

  // Another tab changed the cart.
  useEffect(() => {
    const onStorage = (e) => e.key === STORAGE_KEY && setLines(read());
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  /** Adds `qty` of a product (in a colour variant or the original). Returns false when the cart is full. */
  const add = useCallback(
    (product, variant, qty = 1) => {
      const key = lineKey(product.id, variant?.hex);
      if (!lines.some((l) => l.key === key) && !hasRoom(lines, false)) return false;
      setLines((list) => {
        if (list.some((l) => l.key === key)) {
          return list.map((l) => (l.key === key ? { ...l, qty: clampQty(l.qty + qty), price: product.price_uzs } : l));
        }
        if (!hasRoom(list, false)) return list;
        return [...list, productLine(product, variant, qty)];
      });
      return true;
    },
    [lines]
  );

  /**
   * Adds many at once: [{ product, variant, qty }], or { bundle, qty } for a
   * whole bundle. Returns how many pieces did not fit (20 different products
   * and 5 bundles, 10 of each).
   */
  const addMany = useCallback(
    (entries) => {
      let next = lines;
      let left = 0;
      for (const { product, variant, bundle, qty } of entries) {
        const key = bundle ? bundleKey(bundle.id) : lineKey(product.id, variant?.hex);
        const each = bundle ? pieces({ ...bundleLine(bundle), qty: 1 }) : 1;
        const old = next.find((l) => l.key === key);
        if (!old && !hasRoom(next, Boolean(bundle))) {
          left += qty * each;
          continue;
        }
        const sum = clampQty((old?.qty ?? 0) + qty);
        left += ((old?.qty ?? 0) + qty - sum) * each;
        const line = bundle ? { ...bundleLine(bundle), qty: sum } : productLine(product, variant, sum);
        next = old ? next.map((l) => (l === old ? line : l)) : [...next, line];
      }
      setLines(next);
      return left;
    },
    [lines]
  );

  /** Adds a whole bundle (see lib/bundles.js). Returns false when there is no room. */
  const addBundle = useCallback(
    (bundle) => {
      const key = bundleKey(bundle.id);
      if (!lines.some((l) => l.key === key) && !hasRoom(lines, true)) return false;
      setLines((list) => {
        if (list.some((l) => l.key === key)) return list.map((l) => (l.key === key ? { ...bundleLine(bundle), qty: clampQty(l.qty + 1) } : l));
        return hasRoom(list, true) ? [...list, bundleLine(bundle)] : list;
      });
      return true;
    },
    [lines]
  );

  const setQty = useCallback((key, qty) => setLines((list) => list.map((l) => (l.key === key ? { ...l, qty: clampQty(qty) } : l))), []);
  const remove = useCallback((key) => setLines((list) => list.filter((l) => l.key !== key)), []);
  const removeProducts = useCallback((ids) => setLines((list) => list.filter((l) => !ids.includes(l.product_id))), []);
  const removeBundles = useCallback((ids) => setLines((list) => list.filter((l) => !ids.includes(l.bundle_id))), []);
  const clear = useCallback(() => setLines([]), []);

  /** Refreshes the price snapshot from the live catalogue and drops products no longer on sale. */
  const sync = useCallback((products) => {
    const byId = new Map(products.map((p) => [p.id, p]));
    setLines((list) => {
      const next = list
        .filter((l) => isBundle(l) || byId.has(l.product_id))
        .map((l) => {
          if (isBundle(l)) return l; // see syncBundles
          const p = byId.get(l.product_id);
          return p.price_uzs === l.price && p.thumbnail_url === l.thumbnail_url
            ? l
            : { ...l, price: p.price_uzs, thumbnail_url: p.thumbnail_url, name_uz: p.name_uz, name_ru: p.name_ru, name_en: p.name_en };
        });
      return next.length === list.length && next.every((l, i) => l === list[i]) ? list : next;
    });
  }, []);

  /** The same for bundles: today's price and discount; bundles no longer offered leave the cart. */
  const syncBundles = useCallback((bundles) => {
    const byId = new Map(bundles.map((b) => [b.id, b]));
    setLines((list) => {
      if (!list.some(isBundle)) return list;
      const next = list
        .filter((l) => !isBundle(l) || byId.has(l.bundle_id))
        .map((l) => (isBundle(l) ? { ...bundleLine(byId.get(l.bundle_id)), qty: l.qty } : l));
      return JSON.stringify(next) === JSON.stringify(list) ? list : next;
    });
  }, []);

  const value = useMemo(() => {
    const count = lines.reduce((n, l) => n + pieces(l), 0);
    const total = lines.reduce((s, l) => s + l.qty * l.price, 0);
    return { lines, count, total, add, addMany, addBundle, setQty, remove, removeProducts, removeBundles, clear, sync, syncBundles };
  }, [lines, add, addMany, addBundle, setQty, remove, removeProducts, removeBundles, clear, sync, syncBundles]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>');
  return ctx;
}
