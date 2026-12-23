import { supabase } from './supabase';
import { isMissingSchema } from './dbErrors';

/*
 * Furniture reviews (migration 014): one per user and product, readable by
 * every logged-in user. The author's name is written by the database.
 */

export const REVIEW_MAX = 1000;
export const REVIEWS_PAGE = 6;
const COLUMNS = 'id, user_id, author_name, rating, comment, created_at, updated_at';

const isUnique = (error) => error?.code === '23505';

/** Map product id → { average, reviews }; null when 014 has not been run yet. */
export async function fetchRatings() {
  const { data, error } = await supabase.from('furniture_ratings').select('product_id, average, reviews');
  if (isMissingSchema(error)) return null;
  if (error) throw error;
  return new Map(data.map((r) => [r.product_id, { average: Number(r.average), reviews: r.reviews }]));
}

/** The user's own review (or null). Throws when the table is missing; see isMissingSchema. */
export async function fetchMyReview(productId, userId) {
  const { data, error } = await supabase
    .from('furniture_reviews')
    .select(COLUMNS)
    .eq('product_id', productId)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Everybody else's, newest first. */
export async function fetchReviews(productId, userId, from = 0) {
  const { data, error, count } = await supabase
    .from('furniture_reviews')
    .select(COLUMNS, { count: 'exact' })
    .eq('product_id', productId)
    .neq('user_id', userId)
    .order('created_at', { ascending: false })
    .order('id')
    .range(from, from + REVIEWS_PAGE - 1);
  if (error) throw error;
  return { reviews: data, total: count ?? data.length };
}

export async function saveReview({ productId, userId, rating, comment, exists }) {
  const values = { rating, comment: comment.trim() || null };
  const update = () =>
    supabase.from('furniture_reviews').update(values).eq('product_id', productId).eq('user_id', userId).select(COLUMNS).maybeSingle();
  const insert = () =>
    supabase.from('furniture_reviews').insert({ ...values, product_id: productId, user_id: userId }).select(COLUMNS).single();

  // Another tab may have written or deleted it meanwhile: fall back to the other way.
  let { data, error } = await (exists ? update() : insert());
  if (exists && !error && !data) ({ data, error } = await insert());
  else if (!exists && isUnique(error)) ({ data, error } = await update());
  if (error) throw error;
  return data;
}

export async function deleteReview(id) {
  const { data, error } = await supabase.from('furniture_reviews').delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data.length) throw new Error('not deleted');
}
