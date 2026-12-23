import { useEffect, useState } from 'react';
import { useCart } from '../context/CartContext';
import { fetchBundles } from '../lib/bundles';

/** Bundles on sale ([] while loading or when there are none); also refreshes the ones in the cart. */
export function useBundles() {
  const [bundles, setBundles] = useState([]);
  const { syncBundles } = useCart();
  useEffect(() => {
    let alive = true;
    fetchBundles()
      .then((list) => {
        if (!alive || !list) return;
        setBundles(list);
        syncBundles(list);
      })
      .catch(() => {}); // an extra: the page works without them
    return () => {
      alive = false;
    };
  }, [syncBundles]);
  return bundles;
}
