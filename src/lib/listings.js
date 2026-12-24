import { supabase } from './supabase';
import { isMissingSchema } from './dbErrors';
import { fetchAll } from './fetchAll';
import { MAX_PHOTOS } from '../utils/listingRules';

/*
 * Seller and admin listing management: own listings, create / edit with
 * photos, hide, delete (rows + storage), moderation, profile & avatar.
 */

export const IMAGE_BUCKET = 'property-images';
export const AVATAR_BUCKET = 'avatars';
export { MAX_PHOTOS };
export const STATUSES = ['pending', 'approved', 'rejected'];

const FULL_COLUMNS = '*, property_images(id, url, sort_order)';

function normalize(row) {
  const images = [...(row.property_images ?? [])].sort((a, b) => a.sort_order - b.sort_order);
  const { property_images: _omit, ...rest } = row;
  return { ...rest, images, image: images[0]?.url ?? null };
}

/** The one bucket for the card: hidden wins, otherwise the moderation status. */
export const displayStatus = (p) => (p.is_hidden ? 'hidden' : p.status);

/* ---------------------------------------------------------------- photos */

// Loaded only when a photo is actually picked.
const loadCompressor = () => import('browser-image-compression').then((m) => m.default);

/** Resize to 1920px and re-encode as WebP (~0.8 MB max) in a web worker. */
export async function compressPhoto(file) {
  const imageCompression = await loadCompressor();
  const blob = await imageCompression(file, {
    maxSizeMB: 0.8,
    maxWidthOrHeight: 1920,
    useWebWorker: true,
    fileType: 'image/webp',
    initialQuality: 0.85,
  });
  return blob;
}

/** "https://…/storage/v1/object/public/property-images/a/b/c.webp" → "a/b/c.webp" */
export function storagePath(url, bucket = IMAGE_BUCKET) {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${bucket}/`;
  const i = url.indexOf(marker);
  return i === -1 ? null : decodeURIComponent(url.slice(i + marker.length).split('?')[0]);
}

const newName = () =>
  (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`) + '.webp';

async function uploadPhoto(userId, propertyId, blob) {
  const path = `${userId}/${propertyId}/${newName()}`;
  const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(path, blob, {
    contentType: 'image/webp',
    cacheControl: '31536000',
    upsert: false,
  });
  if (error) throw error;
  return supabase.storage.from(IMAGE_BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Deletes every file of a listing: the paths of its image rows plus anything left in its folder. */
async function removeListingFiles(property) {
  const paths = new Set((property.images ?? []).map((img) => storagePath(img.url)).filter(Boolean));
  const folder = `${property.seller_id}/${property.id}`;
  const { data } = await supabase.storage.from(IMAGE_BUCKET).list(folder, { limit: 100 });
  (data ?? []).forEach((f) => f.id && paths.add(`${folder}/${f.name}`));
  if (!paths.size) return;
  const { error } = await supabase.storage.from(IMAGE_BUCKET).remove([...paths]);
  if (error) throw error;
}

/* ---------------------------------------------------------- seller side */

export async function fetchMyProperties(userId) {
  const { data, error } = await supabase
    .from('properties')
    .select(FULL_COLUMNS)
    .eq('seller_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map(normalize);
}

export async function fetchMyProperty(userId, id) {
  const { data, error } = await supabase
    .from('properties')
    .select(FULL_COLUMNS)
    .eq('seller_id', userId)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data ? normalize(data) : null;
}

export async function setHidden(id, hidden) {
  const { data, error } = await supabase
    .from('properties')
    .update({ is_hidden: hidden })
    .eq('id', id)
    .select('id, is_hidden, status')
    .single();
  if (error) throw error;
  return data;
}

/** Storage first (while the row still proves ownership), then the row; images & favorites cascade. */
export async function deleteProperty(property) {
  await removeListingFiles(property);
  const { error } = await supabase.from('properties').delete().eq('id', property.id);
  if (error) throw error;
}

/** Only the columns the form owns; status & reason are set by the database trigger. */
export function toRow(form) {
  const n = (v) => (v === '' || v == null ? null : Number(v));
  return {
    title: form.title.trim(),
    description: form.description.trim() || null,
    listing_type: form.listing_type,
    property_type: form.property_type,
    price: Number(form.price),
    city: form.city.trim(),
    district: form.district.trim() || null,
    address: form.address.trim() || null,
    latitude: n(form.latitude),
    longitude: n(form.longitude),
    bedrooms: n(form.bedrooms),
    area_m2: n(form.area_m2),
    floor: n(form.floor),
    total_floors: n(form.total_floors),
    condition: form.condition || null,
    amenities: form.amenities,
    has_3d_tour: Boolean(form.has_3d_tour),
  };
}

/**
 * Writes one row or a list of rows of toRow(). A database without migration
 * 019 has no place columns: the rest is saved, and `placeLost` says that a
 * marked place was left out.
 */
export async function writeListings(rows, write) {
  const result = await write(rows);
  if (!isMissingSchema(result.error)) return { ...result, placeLost: false };
  const strip = ({ latitude, longitude, ...rest }) => rest;
  const list = [rows].flat();
  return {
    ...(await write(Array.isArray(rows) ? rows.map(strip) : strip(rows))),
    placeLost: list.some((row) => row.latitude != null),
  };
}

/**
 * Create or update a listing with its photos.
 * photos: [{ key, kind: 'existing', id, url } | { key, kind: 'new', blob }] in display order (first = cover).
 * onProgress(doneCount, totalUploads) is called while uploading.
 * Returns { id, status, placeLost }. If it fails after the row was created, the
 * error carries .propertyId so a retry updates that row instead of
 * creating a second one.
 */
export async function saveProperty({ userId, propertyId, form, photos, originalImages = [], onProgress }) {
  const row = toRow(form);
  let id = propertyId;
  let placeLost;

  if (id) {
    const saved = await writeListings(row, (values) => supabase.from('properties').update(values).eq('id', id));
    if (saved.error) throw saved.error;
    placeLost = saved.placeLost;
  } else {
    const saved = await writeListings({ ...row, seller_id: userId }, (values) =>
      supabase.from('properties').insert(values).select('id').single()
    );
    if (saved.error) throw saved.error;
    id = saved.data.id;
    placeLost = saved.placeLost;
  }

  try {
    // 1. Upload new photos.
    const uploads = photos.filter((p) => p.kind === 'new' && !p.url);
    let done = 0;
    onProgress?.(0, uploads.length);
    for (const photo of uploads) {
      photo.url = await uploadPhoto(userId, id, photo.blob);
      done += 1;
      onProgress?.(done, uploads.length);
    }

    // 2. Removed photos: rows, then files.
    const keptIds = new Set(photos.filter((p) => p.kind === 'existing').map((p) => p.id));
    const removed = originalImages.filter((img) => !keptIds.has(img.id));
    if (removed.length) {
      const { error } = await supabase
        .from('property_images')
        .delete()
        .in(
          'id',
          removed.map((img) => img.id)
        );
      if (error) throw error;
      const paths = removed.map((img) => storagePath(img.url)).filter(Boolean);
      if (paths.length) await supabase.storage.from(IMAGE_BUCKET).remove(paths);
    }

    // 3. Order: update moved rows, insert new ones.
    const original = new Map(originalImages.map((img) => [img.id, img.sort_order]));
    const moved = photos
      .map((p, i) => ({ p, i }))
      .filter(({ p, i }) => p.kind === 'existing' && original.get(p.id) !== i);
    for (const { p, i } of moved) {
      const { error } = await supabase.from('property_images').update({ sort_order: i }).eq('id', p.id);
      if (error) throw error;
    }
    const inserts = photos
      .map((p, i) => ({ p, i }))
      .filter(({ p }) => p.kind === 'new')
      .map(({ p, i }) => ({ property_id: id, url: p.url, sort_order: i }));
    if (inserts.length) {
      const { data, error } = await supabase.from('property_images').insert(inserts).select('id, url');
      if (error) throw error;
      // Mark them saved so a retry does not insert them twice.
      for (const saved of data ?? []) {
        const photo = photos.find((p) => p.url === saved.url);
        if (photo) Object.assign(photo, { kind: 'existing', id: saved.id });
      }
    }
  } catch (err) {
    err.propertyId = id;
    throw err;
  }

  // The database decides the status (an edit with no real change stays approved).
  const { data: saved } = await supabase.from('properties').select('status').eq('id', id).maybeSingle();
  return { id, status: saved?.status ?? 'pending', placeLost };
}

/* ----------------------------------------------------------- admin side */

export async function fetchAllProperties() {
  const rows = await fetchAll(() =>
    supabase
      .from('properties')
      .select(`${FULL_COLUMNS}, seller:profiles!properties_seller_id_fkey(id, full_name, phone, avatar_url)`)
      .order('updated_at', { ascending: false })
      .order('id') // imported rows share one updated_at
  );
  return rows.map(normalize);
}

export async function moderate(id, status, reason = null) {
  const patch = status === 'rejected' ? { status, rejection_reason: reason.trim() } : { status };
  const { data, error } = await supabase
    .from('properties')
    .update(patch)
    .eq('id', id)
    .select('id, status, rejection_reason, updated_at')
    .single();
  if (error) throw error;
  return data;
}

export async function fetchAdminStats() {
  const head = { count: 'exact', head: true };
  const [users, all, pending, active, rows] = await Promise.all([
    supabase.from('profiles').select('id', head),
    supabase.from('properties').select('id', head),
    supabase.from('properties').select('id', head).eq('status', 'pending'),
    supabase.from('properties').select('id', head).eq('status', 'approved').eq('is_hidden', false),
    supabase.from('properties').select('city, property_type'),
  ]);
  const failed = [users, all, pending, active, rows].find((r) => r.error);
  if (failed) throw failed.error;

  const byCity = new Map();
  const byType = new Map();
  for (const { city, property_type } of rows.data ?? []) {
    const c = (city || '—').trim();
    byCity.set(c, (byCity.get(c) ?? 0) + 1);
    byType.set(property_type, (byType.get(property_type) ?? 0) + 1);
  }

  return {
    users: users.count ?? 0,
    properties: all.count ?? 0,
    pending: pending.count ?? 0,
    active: active.count ?? 0,
    byCity: [...byCity.entries()].map(([city, count]) => ({ city, count })).sort((a, b) => b.count - a.count),
    byType: [...byType.entries()].map(([type, count]) => ({ type, count })),
  };
}

export async function fetchPendingCount() {
  const { count, error } = await supabase
    .from('properties')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'pending');
  if (error) throw error;
  return count ?? 0;
}

/* Lets the sidebar badge refresh after an approve / reject / delete. */
const pendingListeners = new Set();
export const onPendingChange = (fn) => {
  pendingListeners.add(fn);
  return () => pendingListeners.delete(fn);
};
export const notifyPendingChange = () => pendingListeners.forEach((fn) => fn());

/* -------------------------------------------------------------- profile */

export async function updateProfile(userId, { full_name, phone, avatar_url }) {
  const patch = { full_name: full_name.trim() || null, phone: phone.trim() || null };
  if (avatar_url !== undefined) patch.avatar_url = avatar_url;
  const { error } = await supabase.from('profiles').update(patch).eq('id', userId);
  if (error) throw error;
}

/** 512px WebP in avatars/<user id>/…; remove the old file only after the profile is saved. */
export async function uploadAvatar(userId, file) {
  const imageCompression = await loadCompressor();
  const blob = await imageCompression(file, {
    maxSizeMB: 0.3,
    maxWidthOrHeight: 512,
    useWebWorker: true,
    fileType: 'image/webp',
  });
  const path = `${userId}/${newName()}`;
  const { error } = await supabase.storage.from(AVATAR_BUCKET).upload(path, blob, {
    contentType: 'image/webp',
    cacheControl: '31536000',
  });
  if (error) throw error;
  return supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path).data.publicUrl;
}

export async function removeAvatarFile(url) {
  const path = storagePath(url, AVATAR_BUCKET);
  if (path) await supabase.storage.from(AVATAR_BUCKET).remove([path]);
}
