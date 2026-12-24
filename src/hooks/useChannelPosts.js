import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../components/ui/Toast';
import { channelErrorKey, fetchChannelPosts, postToChannel } from '../lib/channel';

/** Only a listing that everyone can open belongs in the channel. */
export const canPost = (p) => p.status === 'approved' && !p.is_hidden;

/**
 * Telegram channel state of the moderation page.
 *   posts    Map(property id → { status, error }), null before migration 020
 *   sending  ids being sent now
 *   alerts   failures of this visit, [{ id, code }], until sent or dismissed
 */
export function useChannelPosts() {
  const { t } = useTranslation();
  const toast = useToast();
  const [posts, setPosts] = useState(null);
  const [sending, setSending] = useState(() => new Set());
  const [alerts, setAlerts] = useState([]);

  const load = useCallback(() => fetchChannelPosts().then(setPosts), []);
  useEffect(() => {
    load();
  }, [load]);

  const dismiss = useCallback((id) => setAlerts((list) => list.filter((a) => a.id !== id)), []);

  /** auto: called by an approval, so "already there" (an edited listing) is not worth a message. */
  const send = async (p, { auto = false, force = false } = {}) => {
    const setPost = (post) => setPosts((map) => new Map(map ?? []).set(p.id, post));
    setSending((ids) => new Set(ids).add(p.id));
    try {
      const { already, photo } = await postToChannel(p.id, { force });
      setPost({ status: 'sent', error: null });
      dismiss(p.id);
      if (!already) toast.show(t(photo === 'refused' ? 'admin.channel.toast.noPhoto' : 'admin.channel.toast.sent'));
      else if (!auto) toast.show(t('admin.channel.toast.already'));
    } catch ({ code }) {
      if (code === 'unsure') setPost({ status: 'unsure', error: null });
      else if (code?.startsWith('telegram_')) setPost({ status: 'failed', error: code });
      setAlerts((list) => [{ id: p.id, code }, ...list.filter((a) => a.id !== p.id)]);
      toast.show(t('admin.channel.toast.failed', { reason: t(channelErrorKey(code)) }), { duration: 5000 });
    } finally {
      setSending((ids) => {
        const next = new Set(ids);
        next.delete(p.id);
        return next;
      });
    }
  };

  return { posts, sending, alerts, dismiss, send, reload: load };
}
