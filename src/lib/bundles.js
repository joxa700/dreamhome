import { supabase } from './supabase';
import { isMissingSchema } from './dbErrors';

/*
 * Bundles ("Komplekt", migration 015): 2–6 products with a discount. The
 * prices here are what the visitor sees; an order is priced by send-lead,
 * which reads the products and the percent from the database itself.
 */

export const BUNDLE_MIN = 2;
export const BUNDLE_MAX = 6;
export const DISCOUNT_MAX = 70;

const SELECT = '*, items:furniture_bundle_items(product_id, qty, sort_order, product:furniture_products(*))';

/** One unit after the discount, whole so'm. Keep in step with `discounted` in send-lead. */
export const discounted = (price, percent) => Math.round((price * (100 - percent)) / 100);

/** items: [{ qty, product }] → { list_price, price } of one bundle. */
export function bundlePrice(items, percent) {
  return {
    list_price: items.reduce((s, i) => s + i.qty * i.product.price_uzs, 0),
    price: items.reduce((s, i) => s + i.qty * discounted(i.product.price_uzs, percent), 0),
  };
}

const shape = (row) => {
  const items = (row.items ?? []).filter((i) => i.product).sort((a, b) => a.sort_order - b.sort_order);
  return { ...row, items, ...bundlePrice(items, row.discount_percent) };
};

/** Can it be sold right now: every product still on sale? */
export const isBundleAvailable = (b) => b.is_active && b.items.length >= BUNDLE_MIN && b.items.every((i) => i.product.is_active);

const fetchAll = async () => {
  const { data, error } = await supabase.from('furniture_bundles').select(SELECT).order('created_at').order('id');
  if (error) throw error;
  return data;
};

/** Bundles on sale; null when 015 has not been run yet. A product hidden by RLS takes its bundle off sale. */
export async function fetchBundles() {
  try {
    const rows = await fetchAll();
    return rows.map((row) => ({ ...shape(row), whole: row.items.every((i) => i.product) })).filter((b) => b.whole && isBundleAvailable(b));
  } catch (error) {
    if (isMissingSchema(error)) return null;
    throw error;
  }
}

/** Everything, switched-off bundles too (admin). Throws when the tables are missing. */
export const fetchBundlesAdmin = async () => (await fetchAll()).map(shape);

/** `items`: [{ product, qty }] in display order. */
export async function saveBundle(id, bundle, items) {
  const { error } = await supabase.rpc('save_furniture_bundle', {
    p_id: id,
    p_bundle: bundle,
    p_items: items.map((i) => ({ product_id: i.product.id, qty: i.qty })),
  });
  if (error) throw error;
}

export async function setBundleActive(id, is_active) {
  const { data, error } = await supabase.from('furniture_bundles').update({ is_active }).eq('id', id).select('id');
  if (error) throw error;
  if (!data.length) throw new Error('not saved');
}

export async function deleteBundle(id) {
  const { data, error } = await supabase.from('furniture_bundles').delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data.length) throw new Error('not deleted');
}
