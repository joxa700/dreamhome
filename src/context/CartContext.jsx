import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

/*
 * DREAMHOME Interior cart. Lives in localStorage (dh_cart), so it survives
 * a reload. Each line keeps a snapshot of what the visitor saw — names,
 * thumbnail, variant, the unit price — for the cart panel; the server never
 * trusts it: send-lead reads every price again from furniture_products.
 *
 * line: { key, product_id, variant: { hex, name_uz, name_ru, name_en } | null,
 *         qty (1–10), price, name_uz, name_ru, name_en, thumbnail_url, zone }
 */

const STORAGE_KEY = 'dh_cart';
export const QTY_MAX = 10;
export const LINES_MAX = 20;

const CartContext = createContext(null);

const lineKey = (productId, hex) => `${productId}|${hex ? hex.toLowerCase() : ''}`;
const clampQty = (n) => Math.min(QTY_MAX, Math.max(1, Math.round(Number(n) || 1)));

function read() {
  try {
    const list = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    if (!Array.isArray(list)) return [];
    return list
      .filter((l) => l && typeof l.product_id === 'string' && Number(l.price) > 0)
      .map((l) => ({ ...l, key: lineKey(l.product_id, l.variant?.hex), qty: clampQty(l.qty) }))
      .slice(0, LINES_MAX);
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
      if (!lines.some((l) => l.key === key) && lines.length >= LINES_MAX) return false;
      setLines((list) => {
        if (list.some((l) => l.key === key)) {
          return list.map((l) => (l.key === key ? { ...l, qty: clampQty(l.qty + qty), price: product.price_uzs } : l));
        }
        if (list.length >= LINES_MAX) return list;
        return [
          ...list,
          {
            key,
            product_id: product.id,
            variant: variant ? { hex: variant.hex, name_uz: variant.name_uz, name_ru: variant.name_ru, name_en: variant.name_en } : null,
            qty: clampQty(qty),
            price: product.price_uzs,
            name_uz: product.name_uz,
            name_ru: product.name_ru,
            name_en: product.name_en,
            thumbnail_url: product.thumbnail_url,
            zone: product.zone,
          },
        ];
      });
      return true;
    },
    [lines]
  );

  const setQty = useCallback((key, qty) => setLines((list) => list.map((l) => (l.key === key ? { ...l, qty: clampQty(qty) } : l))), []);
  const remove = useCallback((key) => setLines((list) => list.filter((l) => l.key !== key)), []);
  const removeProducts = useCallback((ids) => setLines((list) => list.filter((l) => !ids.includes(l.product_id))), []);
  const clear = useCallback(() => setLines([]), []);

  /** Refreshes the price snapshot from the live catalogue and drops products no longer on sale. */
  const sync = useCallback((products) => {
    const byId = new Map(products.map((p) => [p.id, p]));
    setLines((list) => {
      const next = list
        .filter((l) => byId.has(l.product_id))
        .map((l) => {
          const p = byId.get(l.product_id);
          return p.price_uzs === l.price && p.thumbnail_url === l.thumbnail_url
            ? l
            : { ...l, price: p.price_uzs, thumbnail_url: p.thumbnail_url, name_uz: p.name_uz, name_ru: p.name_ru, name_en: p.name_en };
        });
      return next.length === list.length && next.every((l, i) => l === list[i]) ? list : next;
    });
  }, []);

  const value = useMemo(() => {
    const count = lines.reduce((n, l) => n + l.qty, 0);
    const total = lines.reduce((s, l) => s + l.qty * l.price, 0);
    return { lines, count, total, add, setQty, remove, removeProducts, clear, sync };
  }, [lines, add, setQty, remove, removeProducts, clear, sync]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>');
  return ctx;
}
