import { estimateTotals } from '../../supabase/functions/_shared/estimate.js';
import { BUNDLES_MAX, QTY_MAX } from '../context/CartContext';
import { parseMaterials } from './furniture';

/*
 * Furnishing estimate ("Jihozlash smetasi") of a listing: three ready
 * packages made from the live catalogue, then the visitor's own changes.
 * Everything here is plain data. The prices are what the visitor sees;
 * send-lead reads products, discounts, the home price and the rate again.
 *
 * line: { key, room, product, qty } | { key, room, bundle, qty }
 */

export const PACKAGES = ['economy', 'comfort', 'premium'];
export const ROOMS = ['living', 'bedroom', 'kitchen', 'office', 'decor'];

/** Above this it is a hotel or a whole building, not a home to furnish from a shop. */
const HOME_ROOMS_MAX = 15;
/** 10 nightstands is the most one order line takes, two for each bed. */
const BEDROOMS_MAX = 5;

/**
 * Does an estimate make sense for this listing? Not when the home is already
 * furnished, needs repair first, or its room count is unknown.
 */
export function canFurnish(p) {
  const rooms = Number(p?.bedrooms); // the column holds the total number of rooms
  return (
    ['apartment', 'house', 'villa'].includes(p?.property_type) &&
    Number.isInteger(rooms) &&
    rooms >= 1 &&
    rooms <= HOME_ROOMS_MAX &&
    p.condition !== 'needs_repair' &&
    !p.amenities?.includes('furniture')
  );
}

/** "3 rooms" → one living room, two bedrooms and a kitchen; from four rooms on, one is a study. */
export function roomPlan(rooms) {
  const office = rooms >= 4 ? 1 : 0;
  const wanted = Math.max(1, rooms - 1 - office);
  const bedroom = Math.min(BEDROOMS_MAX, wanted);
  return { living: 1, bedroom, kitchen: 1, office, studio: rooms === 1, capped: wanted > bedroom };
}

/* ----------------------------------------------------------- packages */

// What stands in each showroom slot, for a database without migration 013 (category).
const SLOT_CATEGORY = {
  living: ['sofa', 'chair', 'table', 'sofa'],
  bedroom: ['bed', 'storage', 'storage', 'decor'],
  kitchen: ['table', 'chair', 'chair', 'storage'],
  office: ['table', 'chair', 'storage', 'lighting'],
  decor: ['decor', 'decor', 'lighting', 'decor'],
};
const categoryOf = (p) => p.category ?? SLOT_CATEGORY[p.zone]?.[p.slot - 1];

const is = (zone, category, test = () => true) => (p) => p.zone === zone && categoryOf(p) === category && test(p);
const isPouf = (p) => p.width_cm < 120;
const isNightstand = (p) => p.width_cm <= 70 && p.height_cm <= 75;
const isPlant = (p) => parseMaterials(p.material).includes('live_plant');

/** What a home needs → which products can be it. */
const ROLES = {
  sofa: is('living', 'sofa', (p) => !isPouf(p)),
  coffeeTable: is('living', 'table'),
  armchair: is('living', 'chair'),
  pouf: is('living', 'sofa', isPouf),
  bed: is('bedroom', 'bed'),
  nightstand: is('bedroom', 'storage', isNightstand),
  chest: is('bedroom', 'storage', (p) => !isNightstand(p)),
  mirror: is('bedroom', 'decor'),
  table: is('kitchen', 'table'),
  seat: is('kitchen', 'chair'),
  sideboard: is('kitchen', 'storage'),
  pendant: (p) => ['kitchen', 'decor'].includes(p.zone) && categoryOf(p) === 'lighting',
  desk: is('office', 'table'),
  deskChair: is('office', 'chair'),
  deskLamp: is('office', 'lighting'),
  shelves: is('office', 'storage'),
  plant: is('decor', 'decor', isPlant),
  accent: is('decor', 'decor', (p) => !isPlant(p)),
};

/** role → [room, [economy, comfort, premium] quantities]. */
const recipe = ({ bedroom: b, office: o, studio }) => ({
  sofa: ['living', [studio ? 0 : 1, 1, 1]],
  coffeeTable: ['living', [studio ? 0 : 1, 1, 1]],
  armchair: ['living', [0, 1, studio ? 1 : 2]],
  pouf: ['living', [0, 0, 1]],
  bed: ['bedroom', [b, b, b]],
  nightstand: ['bedroom', [2 * b, 2 * b, 2 * b]],
  chest: ['bedroom', [0, 1, b]],
  mirror: ['bedroom', [0, 1, b]],
  table: ['kitchen', [1, 1, 1]],
  seat: ['kitchen', [studio ? 2 : 4, 4, 4]],
  pendant: ['kitchen', [0, 1, 1]],
  sideboard: ['kitchen', [0, 0, 1]],
  desk: ['office', [o, o, o]],
  deskChair: ['office', [o, o, o]],
  deskLamp: ['office', [0, o, o]],
  shelves: ['office', [0, 0, o]],
  plant: ['decor', [0, 1, 2]],
  accent: ['decor', [0, 0, 1]],
});

/** Bar stools go with a bar-height table, dining chairs with an ordinary one. */
function seatFits(seat, table) {
  const high = table.height_cm >= 90;
  const stool = seat.height_cm <= 85; // no back: the seat itself is the top
  if (high) return stool ? seat.height_cm >= 60 : seat.height_cm >= 100;
  return stool ? seat.height_cm <= 55 || seat.height_cm >= 76 : seat.height_cm < 110;
}

/** Economy takes the cheapest product for a role, premium the dearest, comfort one in between. */
function pick(products, tier) {
  const sorted = [...products].sort((a, b) => a.price_uzs - b.price_uzs || a.id.localeCompare(b.id));
  return sorted[[0, Math.floor((sorted.length - 1) / 2), sorted.length - 1][tier]] ?? null;
}

const productLine = (product, qty, room) => ({ key: `p|${product.id}`, room, product, qty });
const bundleLine = (bundle, qty, room) => ({ key: `b|${bundle.id}`, room, bundle, qty });

/**
 * Puts bundles in place of separate pieces wherever that is cheaper than the
 * pieces it replaces (a bundle may then bring an extra one along).
 */
function withBundles(needs, bundles) {
  const left = new Map(needs.map((n) => [n.product.id, { ...n }]));
  const covers = (b) => b.items.reduce((s, i) => s + Math.min(left.get(i.product.id)?.qty ?? 0, i.qty) * i.product.price_uzs, 0);
  const lines = [];
  let free = [...bundles];
  while (lines.length < BUNDLES_MAX) {
    const best = free.map((b) => ({ b, saving: covers(b) - b.price })).sort((x, y) => y.saving - x.saving)[0];
    if (!best || best.saving <= 0) break;
    const { b } = best;
    const room = b.items.map((i) => left.get(i.product.id)).find((n) => n?.qty > 0).room;
    let qty = 0;
    while (qty < QTY_MAX && covers(b) > b.price) {
      for (const i of b.items) {
        const n = left.get(i.product.id);
        if (n) n.qty = Math.max(0, n.qty - i.qty);
      }
      qty += 1;
    }
    lines.push(bundleLine(b, qty, room));
    free = free.filter((x) => x !== b);
  }
  return [...lines, ...[...left.values()].filter((n) => n.qty > 0).map((n) => productLine(n.product, n.qty, n.room))];
}

/**
 * [{ code, lines }] for a home with this many rooms. Empty when the catalogue
 * has no sofa, bed or kitchen table on sale: half a home is not an estimate.
 */
export function buildPackages(rooms, products, bundles) {
  const plan = roomPlan(rooms);
  const roles = Object.fromEntries(Object.entries(ROLES).map(([role, test]) => [role, products.filter(test)]));
  if (![roles.sofa, roles.bed, roles.table].every((list) => list.length)) return [];

  const quantities = recipe(plan);
  const packages = PACKAGES.map((code, tier) => {
    const needs = new Map();
    const table = pick(roles.table, tier);
    for (const [role, [room, tiers]] of Object.entries(quantities)) {
      const qty = tiers[tier];
      let options = roles[role];
      if (role === 'seat') {
        const fitting = options.filter((p) => seatFits(p, table));
        if (fitting.length) options = fitting;
      }
      const product = role === 'table' ? table : pick(options, tier);
      if (!qty || !product) continue;
      const same = needs.get(product.id);
      needs.set(product.id, { product, room: same?.room ?? room, qty: Math.min(QTY_MAX, (same?.qty ?? 0) + qty) });
    }
    return { code, lines: withBundles([...needs.values()], bundles) };
  });
  // A small catalogue can make two packages the same: offer only real steps up.
  return packages.filter((p, i) => i === 0 || furnitureTotals(p.lines).total > furnitureTotals(packages[i - 1].lines).total);
}

/* ------------------------------------------------------------ changes */

/** Adds to the line of the same product, or null when that would pass 10 of it. */
function merge(lines, added) {
  let next = lines;
  for (const line of added) {
    const same = next.find((l) => l.key === line.key);
    const qty = (same?.qty ?? 0) + line.qty;
    if (qty > QTY_MAX) return null;
    next = same ? next.map((l) => (l === same ? { ...l, qty } : l)) : [...next, line];
  }
  return next;
}

/** Replaces a line where it stands; null when a product would pass 10 pieces. */
function replaceLine(lines, key, added) {
  const at = lines.findIndex((l) => l.key === key);
  const rest = lines.filter((l) => l.key !== key);
  const fresh = added.filter((a) => !rest.some((l) => l.key === a.key));
  const merged = merge(rest, added.filter((a) => !fresh.includes(a)));
  return merged && fresh.every((l) => l.qty <= QTY_MAX) ? [...merged.slice(0, at), ...fresh, ...merged.slice(at)] : null;
}

export const setLineQty = (lines, key, qty) => lines.map((l) => (l.key === key ? { ...l, qty: Math.min(QTY_MAX, Math.max(1, qty)) } : l));
export const removeLine = (lines, key) => lines.filter((l) => l.key !== key);

/** Another product in the same place, as many of it. */
export function swapLine(lines, key, product) {
  const line = lines.find((l) => l.key === key);
  return line ? replaceLine(lines, key, [productLine(product, line.qty, line.room)]) : lines;
}

/** A bundle as separate pieces at their own prices, so that each can be changed. */
export function splitBundle(lines, key) {
  const line = lines.find((l) => l.key === key);
  if (!line?.bundle) return lines;
  return replaceLine(lines, key, line.bundle.items.map((i) => productLine(i.product, i.qty * line.qty, line.room)));
}

/** The same lines at today's prices, without what has left the shop. */
export function refreshLines(lines, products, bundles) {
  const productById = new Map(products.map((p) => [p.id, p]));
  const bundleById = new Map(bundles.map((b) => [b.id, b]));
  return lines.flatMap((l) => {
    if (l.bundle) return bundleById.has(l.bundle.id) ? [{ ...l, bundle: bundleById.get(l.bundle.id) }] : [];
    return productById.has(l.product.id) ? [{ ...l, product: productById.get(l.product.id) }] : [];
  });
}

/** Products to offer instead of `current`: the same kind first, then the same room, then the rest. */
export function swapOptions(products, current) {
  const rank = (p) => (categoryOf(p) === categoryOf(current) ? 0 : p.zone === current.zone ? 1 : 2);
  return products
    .filter((p) => p.id !== current.id)
    .map((product) => ({ product, similar: rank(product) === 0, rank: rank(product) }))
    .sort((a, b) => a.rank - b.rank || a.product.price_uzs - b.product.price_uzs);
}

/* ------------------------------------------------------------- totals */

export const linePrice = (l) => l.qty * (l.bundle ? l.bundle.price : l.product.price_uzs);
export const lineListPrice = (l) => l.qty * (l.bundle ? l.bundle.list_price : l.product.price_uzs);

/** { list, discount, total, pieces } in so'm. */
export function furnitureTotals(lines) {
  const list = lines.reduce((s, l) => s + lineListPrice(l), 0);
  const total = lines.reduce((s, l) => s + linePrice(l), 0);
  const pieces = lines.reduce((n, l) => n + l.qty * (l.bundle ? l.bundle.items.reduce((k, i) => k + i.qty, 0) : 1), 0);
  return { list, discount: list - total, total, pieces };
}

/** Everything the summary shows. `rate`: { usd_uzs, rate_date } | null. */
export function summarize(property, lines, rate) {
  const furniture = furnitureTotals(lines);
  const homeUsd = Number(property.price) || 0;
  return {
    homeUsd,
    listingType: property.listing_type,
    furniture,
    rate,
    ...estimateTotals({ homeUsd, listingType: property.listing_type, furnitureUzs: furniture.total, rate: rate?.usd_uzs ?? null }),
  };
}


/** The same summary from what send-lead saved: its prices, its rate. */
export function savedSummary({ items, total_uzs, estimate: e }) {
  return {
    homeUsd: e.home_usd,
    listingType: e.listing_type,
    furniture: {
      list: e.list_total_uzs,
      discount: e.discount_uzs,
      total: total_uzs,
      pieces: items.reduce((n, i) => n + i.qty, 0),
    },
    rate: e.usd_uzs ? { usd_uzs: e.usd_uzs, rate_date: e.rate_date } : null,
    ...estimateTotals({ homeUsd: e.home_usd, listingType: e.listing_type, furnitureUzs: total_uzs, rate: e.usd_uzs }),
  };
}
