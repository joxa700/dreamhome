import { supabase } from './supabase';
import { isMissingSchema } from './dbErrors';
import { storagePath } from './listings';

/*
 * DREAMHOME Interior — furniture catalogue (orders: lib/orders.js).
 * Products live in furniture_products (migration 006); RLS lets everyone
 * read active rows and only an admin write. Files go to the "furniture"
 * bucket under products/<product id>/. Demo products (seed 007) point at
 * /furniture/... files shipped with the site; those are never deleted.
 */

export const FURNITURE_BUCKET = 'furniture';
export const ZONES = ['living', 'bedroom', 'kitchen', 'office', 'decor'];
export const SLOTS = [1, 2, 3, 4];
export const MODEL_MAX_MB = 15;
export const THUMB_MAX_MB = 10;
export const MAX_VARIANTS = 8;
export const MATERIALS = [
  'oak',
  'walnut',
  'leather',
  'eco_leather',
  'velvet',
  'linen',
  'boucle',
  'metal',
  'brass',
  'concrete',
  'marble',
  'glass',
  'ceramic',
  'terracotta',
  'live_plant',
];

/** "oak,leather" ⇄ ['oak', 'leather'] */
export const parseMaterials = (value) =>
  String(value ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

/** The name / description of a product in the UI language (falls back to Uzbek). */
export function localized(product, field, lng) {
  const lang = ['uz', 'ru', 'en'].includes(lng) ? lng : 'uz';
  return product?.[`${field}_${lang}`] || product?.[`${field}_uz`] || '';
}

export const variantName = (variant, lng) => variant?.[`name_${lng}`] || variant?.name_uz || '';

export class FurnitureError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

const toError = (error) =>
  // 23505 = unique violation: another active product holds this (zone, slot).
  new FurnitureError(error?.code === '23505' ? 'slot_taken' : 'generic');

export const furnitureErrorKey = (err) =>
  err?.code === 'slot_taken' ? 'admin.furniture.errors.slotTaken' : 'admin.furniture.errors.generic';

/* --------------------------------------------------------------- read */

export async function fetchFurnitureAdmin() {
  const { data, error } = await supabase
    .from('furniture_products')
    .select('*')
    .order('zone')
    .order('slot')
    .order('is_active', { ascending: false });
  if (error) throw error;
  // Zones in showroom order, not alphabetical.
  return (data ?? []).sort((a, b) => ZONES.indexOf(a.zone) - ZONES.indexOf(b.zone));
}

/** Active products for the 3D showroom (public: RLS lets anyone read active rows). */
export async function fetchShowroomProducts() {
  const { data, error } = await supabase
    .from('furniture_products')
    .select(
      // '*' rather than a column list: a database without migration 008 (variant_material) still opens the showroom
      '*'
    )
    .eq('is_active', true)
    .order('zone')
    .order('slot');
  if (error) throw error;
  return (data ?? []).filter((p) => ZONES.includes(p.zone) && SLOTS.includes(p.slot) && p.model_url);
}

/** One product for its page; null when it does not exist or is not on sale. */
export async function fetchProduct(id) {
  const { data, error } = await supabase.from('furniture_products').select('*').eq('id', id).maybeSingle();
  if (error?.code === '22P02') return null; // not a uuid
  if (error) throw error;
  return data;
}

/* -------------------------------------------------------------- files */

/** A GLB starts with the ASCII magic "glTF". */
export async function isGlb(file) {
  if (!file || !/\.glb$/i.test(file.name)) return false;
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  return String.fromCharCode(...head) === 'glTF';
}

const uuid = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

async function upload(productId, blob, ext, contentType) {
  const path = `products/${productId}/${uuid()}.${ext}`;
  const { error } = await supabase.storage.from(FURNITURE_BUCKET).upload(path, blob, {
    contentType,
    cacheControl: '31536000',
    upsert: false,
  });
  if (error) throw error;
  return supabase.storage.from(FURNITURE_BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Re-encodes a picked thumbnail as WebP, 800 px max. Loaded only when needed. */
async function compressThumb(file) {
  const { default: imageCompression } = await import('browser-image-compression');
  return imageCompression(file, {
    maxSizeMB: 0.4,
    maxWidthOrHeight: 800,
    useWebWorker: true,
    fileType: 'image/webp',
    initialQuality: 0.85,
  });
}

async function removeFiles(urls) {
  const paths = urls.map((u) => storagePath(u, FURNITURE_BUCKET)).filter(Boolean);
  if (paths.length) await supabase.storage.from(FURNITURE_BUCKET).remove(paths);
}

/* -------------------------------------------------------------- write */

// Columns of migration 013: a database without them still saves the rest.
const withoutFilterFields = ({ category, colors, ...rest }) => rest;

/**
 * Creates or updates a product.
 * `modelFile` / `thumbFile` (File or Blob) replace the current files; the old
 * ones are removed from the bucket only after the row is saved.
 * `partial` in the answer: the database has no category / colors yet (013).
 */
export async function saveFurniture({ id, row, modelFile, thumbFile, original, onStep }) {
  const productId = id ?? uuid();
  const uploaded = [];
  try {
    const patch = { ...row };
    if (modelFile) {
      onStep?.('model');
      patch.model_url = await upload(productId, modelFile, 'glb', 'model/gltf-binary');
      uploaded.push(patch.model_url);
    }
    if (thumbFile) {
      onStep?.('thumb');
      const blob = thumbFile.type === 'image/webp' && thumbFile.size < 600_000 ? thumbFile : await compressThumb(thumbFile);
      patch.thumbnail_url = await upload(productId, blob, 'webp', 'image/webp');
      uploaded.push(patch.thumbnail_url);
    }
    onStep?.('save');
    const write = (values) =>
      (id
        ? supabase.from('furniture_products').update(values).eq('id', id)
        : supabase.from('furniture_products').insert({ ...values, id: productId })
      )
        .select('*')
        .single();
    let { data, error } = await write(patch);
    const partial = isMissingSchema(error);
    if (partial) ({ data, error } = await write(withoutFilterFields(patch)));
    if (error) throw toError(error);

    const stale = [];
    if (modelFile && original?.model_url) stale.push(original.model_url);
    if (thumbFile && original?.thumbnail_url) stale.push(original.thumbnail_url);
    await removeFiles(stale).catch(() => {});
    return { ...data, partial };
  } catch (err) {
    // Nothing points at the new files: do not leave them in the bucket.
    await removeFiles(uploaded).catch(() => {});
    throw err instanceof FurnitureError ? err : new FurnitureError('generic');
  }
}

export async function setFurnitureActive(id, isActive) {
  const { data, error } = await supabase
    .from('furniture_products')
    .update({ is_active: isActive })
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw toError(error);
  return data;
}

/** Deletes the row, then every file of the product in the bucket. */
export async function deleteFurniture(product) {
  const { error } = await supabase.from('furniture_products').delete().eq('id', product.id);
  if (error) throw toError(error);
  // The row is gone; from here on a failure only leaves files behind.
  try {
    const folder = `products/${product.id}`;
    const urls = [product.model_url, product.thumbnail_url];
    const paths = new Set(urls.map((u) => storagePath(u, FURNITURE_BUCKET)).filter(Boolean));
    const { data } = await supabase.storage.from(FURNITURE_BUCKET).list(folder, { limit: 100 });
    if (Array.isArray(data)) data.forEach((f) => f.id && paths.add(`${folder}/${f.name}`));
    if (paths.size) {
      const { error: rmError } = await supabase.storage.from(FURNITURE_BUCKET).remove([...paths]);
      if (rmError) throw rmError;
    }
  } catch {
    throw new FurnitureError('files');
  }
}
