import { useTranslation } from 'react-i18next';
import { canPost } from '../../hooks/useChannelPosts';
import { channelErrorKey } from '../../lib/channel';
import { CloseIcon, SendIcon } from '../ui/Icons';

/* Telegram channel parts of the admin's listings page. */

/** "In the channel" / "not in the channel"; nothing for a listing that was never sent. */
export function ChannelBadge({ p, post }) {
  const { t } = useTranslation();
  if (post?.status === 'sent')
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-beige-dark px-2.5 py-0.5 text-xs whitespace-nowrap text-ink-soft">
        <SendIcon className="h-3 w-3" />
        {t('admin.channel.inChannel')}
      </span>
    );
  if (!canPost(p) || !['failed', 'unsure'].includes(post?.status)) return null;
  return (
    <span className="rounded-full bg-[#fbecea] px-2.5 py-1 text-xs whitespace-nowrap text-[#9a3f34]">
      {t('admin.channel.notInChannel')}
    </span>
  );
}

/** Why the last try failed, one line. */
export function ChannelReason({ p, post, className = '' }) {
  const { t } = useTranslation();
  if (!canPost(p) || !['failed', 'unsure'].includes(post?.status)) return null;
  return (
    <p className={`text-xs text-[#9a3f34] ${className}`}>
      {t(channelErrorKey(post.status === 'unsure' ? 'unsure' : post.error))}
    </p>
  );
}

/** `retry`: it was tried before, whatever the saved state says. */
export function ChannelButton({ p, post, busy, onSend, retry = false, size = 'text-xs px-3.5 py-2' }) {
  const { t } = useTranslation();
  if (!canPost(p) || post?.status === 'sent') return null;
  return (
    <button type="button" disabled={busy} onClick={() => onSend(p)} className={`btn btn-outline ${size}`}>
      {busy ? (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink/20 border-t-ink" />
      ) : (
        <SendIcon className="h-4 w-4" />
      )}
      {t(`admin.channel.${busy ? 'sending' : retry || post ? 'resend' : 'send'}`)}
    </button>
  );
}

/** Listings that were approved (or sent by hand) during this visit but did not reach the channel. */
export function ChannelAlerts({ alerts, items, posts, sending, onSend, onDismiss }) {
  const { t } = useTranslation();
  const rows = alerts.map((a) => ({ ...a, p: items.find((p) => p.id === a.id) })).filter((a) => a.p);
  if (!rows.length) return null;
  return (
    <section
      aria-label={t('admin.channel.alerts')}
      className="rounded-2xl border border-[#e7c3bd] bg-[#fbf1ef] px-4 py-1 text-sm text-[#8f3a30] sm:px-5"
    >
      <ul className="max-h-80 divide-y divide-[#e7c3bd] overflow-y-auto">
        {rows.map(({ id, code, p }) => (
          <li key={id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="font-medium break-words">{t('admin.channel.alert', { title: p.title })}</p>
              <p className="mt-0.5">{t(channelErrorKey(code))}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <ChannelButton p={p} post={posts?.get(id)} busy={sending.has(id)} onSend={onSend} retry />
              <button
                type="button"
                onClick={() => onDismiss(id)}
                aria-label={t('admin.channel.dismiss')}
                className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-ink/5"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
