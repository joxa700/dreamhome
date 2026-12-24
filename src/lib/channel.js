import { isMissingSchema } from './dbErrors';
import { fetchAll } from './fetchAll';
import { supabase } from './supabase';

/*
 * The public Telegram channel (admin only). The "post-to-channel" Edge
 * Function writes the post and makes sure that a listing goes there once;
 * the bot token and the channel id live on the server.
 */

export class ChannelError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

/**
 * Map of property id → { status: 'sending' | 'sent' | 'failed' | 'unsure', error }.
 * null: migration 020 has not been run. Any other problem gives an empty map:
 * the page still works, and the function refuses to send a listing twice.
 */
export async function fetchChannelPosts() {
  try {
    const rows = await fetchAll(() =>
      supabase.from('channel_posts').select('property_id, status, error').order('property_id')
    );
    return new Map(rows.map(({ property_id, ...post }) => [property_id, post]));
  } catch (error) {
    return isMissingSchema(error) ? null : new Map();
  }
}

/** → { ok, already?, photo? }, see supabase/functions/post-to-channel/index.ts */
export async function postToChannel(propertyId, { force = false } = {}) {
  const { data, error } = await supabase.functions.invoke('post-to-channel', {
    body: { property_id: propertyId, force },
  });
  if (!error) return data;

  const response = error.context;
  let body = null;
  if (typeof response?.json === 'function') body = await response.json().catch(() => null);
  if (body?.error) throw new ChannelError(body.error);
  // The function is not deployed yet.
  if (response?.status === 404) throw new ChannelError('not_ready');
  if (error.name === 'FunctionsFetchError') throw new ChannelError('network');
  throw new ChannelError('generic');
}

const ERRORS = [
  'unauthorized', 'forbidden', 'not_found', 'not_public', 'not_ready', 'not_configured', 'busy', 'unsure',
  'telegram_setup', 'telegram_limit', 'telegram_refused', 'network',
];
export const channelErrorKey = (code) => `admin.channel.errors.${ERRORS.includes(code) ? code : 'generic'}`;
