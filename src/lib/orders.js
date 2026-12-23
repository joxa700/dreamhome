import { supabase } from './supabase';
import { isMissingSchema } from './dbErrors';
import { ORDER_TYPE } from './leads';

/*
 * Furniture orders (leads of type furniture_order, migrations 006 / 008 / 012).
 * send-lead writes them with the caller's user_id; RLS lets a buyer read
 * their own and only an admin read all and move order_status.
 */

/** The four steps of the progress bar, in order. */
export const ORDER_STEPS = ['accepted', 'assembling', 'on_the_way', 'delivered'];
export const ORDER_STATUSES = [...ORDER_STEPS, 'cancelled'];

/** Before migration 012 an order only has the lead status. */
const withStatus = (order) => ({
  ...order,
  order_status: ORDER_STATUSES.includes(order.order_status) ? order.order_status : order.status === 'closed' ? 'delivered' : 'accepted',
});

/** Admin: every order. '*' so that an older database still lists them. */
export async function fetchFurnitureOrders() {
  const { data, error } = await supabase
    .from('leads')
    .select('*')
    .eq('type', ORDER_TYPE)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map(withStatus);
}

/** The signed-in user's own orders; null when migration 012 has not been run. */
export async function fetchMyOrders(userId) {
  const { data, error } = await supabase
    .from('leads')
    .select('*')
    .eq('type', ORDER_TYPE)
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (isMissingSchema(error)) return null;
  if (error) throw error;
  return (data ?? []).map(withStatus);
}

export async function updateOrderStatus(id, orderStatus) {
  const { data, error } = await supabase
    .from('leads')
    .update({ order_status: orderStatus })
    .eq('id', id)
    .select('id, order_status, updated_at')
    .single();
  if (error) throw error;
  return data;
}

/** Orders nobody has started on: the sidebar badge. */
export async function fetchNewOrdersCount() {
  const count = (column, value) =>
    supabase.from('leads').select('id', { count: 'exact', head: true }).eq('type', ORDER_TYPE).eq(column, value);
  let res = await count('order_status', 'accepted');
  // A HEAD answer has no body, so the error carries no code: just try the old column.
  if (res.error) res = await count('status', 'new');
  if (res.error) throw res.error;
  return res.count ?? 0;
}
