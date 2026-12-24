import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import Page from '../../../components/Page';
import Modal from '../../../components/ui/Modal';
import { PropertyLocation } from '../../../components/map/LazyMap';
import Gallery from '../../../components/property/Gallery';
import ImageWithFallback from '../../../components/ui/ImageWithFallback';
import { amenityIcon } from '../../../components/property/amenities';
import { Avatar } from '../../../components/layout/UserMenu';
import {
  ConfirmModal,
  EmptyState,
  FilterTabs,
  LoadError,
  PageHeader,
  StatusBadge,
} from '../../../components/dashboard/DashboardUI';
import { ChannelAlerts, ChannelBadge, ChannelButton, ChannelReason } from '../../../components/dashboard/ChannelPosts';
import { CheckIcon, CloseIcon, CubeIcon, EyeIcon, PencilIcon, SearchIcon, UploadIcon } from '../../../components/ui/Icons';
import { useToast } from '../../../components/ui/Toast';
import { useAuth } from '../../../context/AuthContext';
import { canPost, useChannelPosts } from '../../../hooks/useChannelPosts';
import {
  deleteProperty,
  fetchAllProperties,
  moderate,
  notifyPendingChange,
  STATUSES,
} from '../../../lib/listings';
import { sized } from '../../../lib/images';
import { formatArea, formatDate, formatPrice, placeLabel } from '../../../utils/format';

const TABS = ['pending', 'approved', 'rejected', 'all'];
const PAGE_SIZE = 50;
const REASON_MIN = 10;
const REASON_PRESETS = ['photos', 'price', 'info', 'duplicate'];

function Actions({ p, busy, channel, onApprove, onReject, onDelete, size = 'text-xs px-3.5 py-2', className = '' }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {/* Only the owner can upload photos (storage policy), so only own listings are editable here. */}
      {p.seller_id === user.id && (
        <Link to={`/admin/properties/${p.id}/edit`} className={`btn btn-outline ${size}`}>
          <PencilIcon className="h-4 w-4" />
          {t('admin.properties.actions.edit')}
        </Link>
      )}
      {p.status !== 'approved' && (
        <button type="button" disabled={busy} onClick={() => onApprove(p)} className={`btn btn-primary ${size}`}>
          <CheckIcon className="h-4 w-4" />
          {t('admin.properties.actions.approve')}
        </button>
      )}
      {/* Without migration 020 there is nothing to show yet. */}
      {channel.posts && (
        <ChannelButton
          p={p}
          post={channel.posts.get(p.id)}
          busy={channel.sending.has(p.id)}
          onSend={channel.onSend}
          size={size}
        />
      )}
      {p.status !== 'rejected' && (
        <button type="button" disabled={busy} onClick={() => onReject(p)} className={`btn btn-outline ${size}`}>
          <CloseIcon className="h-4 w-4" />
          {t('admin.properties.actions.reject')}
        </button>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={() => onDelete(p)}
        className={`btn text-[#a2473c] hover:bg-[#fbf1ef] ${size}`}
      >
        {t('admin.properties.actions.delete')}
      </button>
    </div>
  );
}

function PreviewModal({ p, open, onClose, busy, channel, ...actions }) {
  const { t, i18n } = useTranslation();
  if (!p) return <Modal open={false} onClose={onClose} title="" />;

  const floor =
    p.floor != null && p.total_floors != null
      ? t('detail.floorOf', { floor: p.floor, total: p.total_floors })
      : p.total_floors != null
        ? t('detail.floorsTotal', { count: p.total_floors })
        : '—';
  const rows = [
    [t('detail.fields.price'), formatPrice(p.price, p.listing_type, t)],
    [t('detail.fields.listing'), t(`property.listing.${p.listing_type}`)],
    [t('detail.fields.type'), t(`property.types.${p.property_type}`)],
    [t('detail.fields.address'), [p.address, placeLabel(p)].filter(Boolean).join(' · ') || '—'],
    [t('detail.fields.bedrooms'), p.bedrooms ?? '—'],
    [t('detail.fields.area'), p.area_m2 != null ? t('property.area', { value: formatArea(p.area_m2) }) : '—'],
    [t('detail.fields.floor'), floor],
    [t('detail.fields.condition'), p.condition ? t(`property.condition.${p.condition}`) : '—'],
    [t('listingForm.fields.tour'), p.has_3d_tour ? t('listingForm.yes') : t('listingForm.no')],
    [t('admin.properties.created'), formatDate(p.created_at, i18n.resolvedLanguage)],
    [t('admin.properties.updated'), formatDate(p.updated_at ?? p.created_at, i18n.resolvedLanguage)],
  ];

  return (
    <Modal open={open} onClose={onClose} size="max-w-5xl" title={p.title} subtitle={placeLabel(p)}>
      <div className="space-y-8">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={p.status} />
          {p.is_hidden && <StatusBadge status="hidden" />}
          <ChannelBadge p={p} post={channel.posts?.get(p.id)} />
          <ChannelReason p={p} post={channel.posts?.get(p.id)} className="w-full" />
        </div>

        {p.status === 'rejected' && p.rejection_reason && (
          <div className="rounded-xl border border-[#e7c3bd] bg-[#fbf1ef] px-4 py-3 text-sm text-[#8f3a30]">
            <p className="text-xs font-medium">{t('seller.rejectionReason')}</p>
            <p className="mt-1 whitespace-pre-line">{p.rejection_reason}</p>
          </div>
        )}

        <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
          <div className="min-w-0 space-y-6">
            <Gallery key={p.id} images={p.images} title={p.title} />
            {p.description && (
              <div>
                <h3 className="text-xl">{t('detail.description')}</h3>
                <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-ink-soft">{p.description}</p>
              </div>
            )}
            {p.amenities?.length > 0 && (
              <div>
                <h3 className="text-xl">{t('detail.amenities')}</h3>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {p.amenities.map((code) => {
                    const Icon = amenityIcon(code);
                    return (
                      <li key={code} className="flex items-center gap-2 rounded-full border border-beige px-3 py-1.5 text-xs">
                        <Icon className="h-4 w-4 text-gold-dark" />
                        {t(`amenities.${code}`, { defaultValue: code })}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          <div className="space-y-6">
            <dl className="divide-y divide-beige rounded-2xl border border-beige">
              {rows.map(([label, value]) => (
                <div key={label} className="grid grid-cols-[minmax(6rem,42%)_1fr] gap-3 px-4 py-2.5 text-sm">
                  <dt className="text-muted">{label}</dt>
                  <dd className="min-w-0 break-words">{value}</dd>
                </div>
              ))}
            </dl>
            <PropertyLocation property={p} className="h-56" />
            <div className="rounded-2xl border border-beige p-4">
              <p className="text-xs text-muted">{t('detail.seller')}</p>
              <div className="mt-3 flex items-center gap-3">
                <Avatar profile={p.seller} user={null} size="h-11 w-11" />
                <div className="min-w-0 text-sm">
                  <p className="truncate font-medium">{p.seller?.full_name || t('detail.sellerFallback')}</p>
                  <p className="text-ink-soft">{p.seller?.phone || '—'}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-beige pt-6 sm:flex-row sm:items-center sm:justify-between">
          {p.status === 'approved' && !p.is_hidden ? (
            <Link to={`/properties/${p.id}`} target="_blank" className="link-underline self-start text-sm text-ink-soft hover:text-ink">
              {t('admin.properties.openPublic')}
            </Link>
          ) : (
            <span />
          )}
          <Actions p={p} busy={busy} channel={channel} size="px-5 py-2.5" {...actions} />
        </div>
      </div>
    </Modal>
  );
}

function RejectModal({ p, open, onClose, onSubmit, busy }) {
  const { t } = useTranslation();
  const id = useId();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setReason('');
      setError('');
    }
  }, [open]);

  const submit = (e) => {
    e.preventDefault();
    const text = reason.trim();
    if (!text) return setError(t('validation.required'));
    if (text.length < REASON_MIN) return setError(t('admin.properties.reject.tooShort', { count: REASON_MIN }));
    onSubmit(text);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!busy}
      title={t('admin.properties.reject.title')}
      subtitle={p ? t('admin.properties.reject.text', { title: p.title }) : ''}
    >
      <form onSubmit={submit} noValidate className="space-y-5">
        <div className="flex flex-wrap gap-2">
          {REASON_PRESETS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                const preset = t(`admin.properties.reject.presets.${key}`);
                setReason((r) => (r.trim() ? `${r.trim()}\n${preset}` : preset));
                setError('');
              }}
              className="rounded-full border border-beige-dark px-3 py-1.5 text-xs text-ink-soft transition-colors hover:border-ink hover:text-ink"
            >
              {t(`admin.properties.reject.presets.${key}`)}
            </button>
          ))}
        </div>
        <div>
          <label htmlFor={id} className="mb-2 block text-sm font-medium text-ink-soft">
            {t('admin.properties.reject.label')}
          </label>
          <textarea
            id={id}
            rows={5}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              setError('');
            }}
            maxLength={1000}
            className="input-lux resize-y"
            aria-invalid={error ? 'true' : 'false'}
            placeholder={t('admin.properties.reject.placeholder')}
          />
          {error && (
            <p role="alert" className="mt-1.5 text-[0.8rem] text-[#b4483c]">
              {error}
            </p>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <button type="button" onClick={onClose} disabled={busy} className="btn btn-outline">
            {t('common.cancel')}
          </button>
          <button type="submit" disabled={busy} className="btn btn-danger">
            {busy && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />}
            {t('admin.properties.actions.reject')}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function AdminProperties() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = TABS.includes(params.get('tab')) ? params.get('tab') : 'pending';
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [busyId, setBusyId] = useState(null);
  const [previewId, setPreviewId] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [resending, setResending] = useState(null);
  const { posts, sending, alerts, dismiss, send, reload: reloadPosts } = useChannelPosts();

  const load = useCallback(() => {
    setLoading(true);
    setError(false);
    fetchAllProperties()
      .then(setItems)
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => setLimit(PAGE_SIZE), [tab, query]);

  const counts = useMemo(() => {
    const c = { all: items.length, pending: 0, approved: 0, rejected: 0 };
    items.forEach((p) => STATUSES.includes(p.status) && (c[p.status] += 1));
    return c;
  }, [items]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter(
      (p) =>
        (tab === 'all' || p.status === tab) &&
        (!q ||
          [p.title, p.city, p.district, p.address, p.seller?.full_name, p.seller?.phone].some((v) =>
            v?.toLowerCase().includes(q)
          ))
    );
  }, [items, tab, query]);

  const preview = items.find((p) => p.id === previewId) ?? null;

  const apply = (id, patch) => setItems((list) => list.map((p) => (p.id === id ? { ...p, ...patch } : p)));

  const approve = async (p) => {
    setBusyId(p.id);
    try {
      const saved = await moderate(p.id, 'approved');
      apply(p.id, saved);
      notifyPendingChange();
      toast.show(t('admin.properties.toast.approved'));
      // Not awaited: the approval stands whatever Telegram says.
      send({ ...p, ...saved }, { auto: true });
    } catch {
      toast.show(t('admin.properties.toast.error'));
    } finally {
      setBusyId(null);
    }
  };

  const reject = async (reason) => {
    const p = rejecting;
    setBusyId(p.id);
    try {
      apply(p.id, await moderate(p.id, 'rejected', reason));
      notifyPendingChange();
      toast.show(t('admin.properties.toast.rejected'));
      setRejecting(null);
    } catch {
      toast.show(t('admin.properties.toast.error'));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async () => {
    const p = deleting;
    setBusyId(p.id);
    try {
      await deleteProperty(p);
      setItems((list) => list.filter((x) => x.id !== p.id));
      if (previewId === p.id) setPreviewId(null);
      notifyPendingChange();
      toast.show(t('admin.properties.toast.deleted'));
      setDeleting(null);
    } catch {
      toast.show(t('admin.properties.toast.error'));
    } finally {
      setBusyId(null);
    }
  };

  // No answer last time: the post may be there, so the admin looks at the channel first.
  const onSend = (p) => (posts?.get(p.id)?.status === 'unsure' ? setResending(p) : send(p));
  const channel = { posts, sending, onSend };

  const wide = (p) => p.seller_id === user.id || (posts && canPost(p) && posts.get(p.id)?.status !== 'sent');

  const actionProps = { channel, onApprove: approve, onReject: setRejecting, onDelete: setDeleting };

  return (
    <Page className="space-y-7">
      <PageHeader
        eyebrow={t('roles.admin')}
        title={t('admin.properties.title')}
        subtitle={t('admin.properties.subtitle')}
        action={
          <Link to="/admin/properties/import" className="btn btn-outline">
            <UploadIcon className="h-4 w-4" />
            {t('listingImport.open')}
          </Link>
        }
      />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <FilterTabs
          label={t('admin.properties.title')}
          value={tab}
          onChange={(key) => setParams({ tab: key }, { replace: true })}
          tabs={TABS.map((key) => ({
            key,
            text: t(`admin.properties.tabs.${key}`),
            count: loading ? null : counts[key],
          }))}
        />
        <label className="relative block lg:w-80">
          <span className="sr-only">{t('admin.properties.search')}</span>
          <SearchIcon className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('admin.properties.search')}
            className="input-lux pl-11"
          />
        </label>
      </div>

      <ChannelAlerts
        alerts={alerts}
        items={items}
        posts={posts}
        sending={sending}
        onSend={onSend}
        onDismiss={dismiss}
      />

      {error ? (
        <LoadError
          onRetry={() => {
            load();
            reloadPosts();
          }}
        />
      ) : loading ? (
        <div className="space-y-3" aria-hidden>
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="card-lux h-28 animate-pulse" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={CubeIcon}
          title={query ? t('admin.properties.emptySearch') : t(`admin.properties.empty.${tab}`)}
        />
      ) : (
        <ul className="space-y-3">
          <AnimatePresence initial={false}>
            {visible.slice(0, limit).map((p) => (
              <motion.li
                key={p.id}
                layout
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="card-lux flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5"
              >
                <button
                  type="button"
                  onClick={() => setPreviewId(p.id)}
                  className="group relative block shrink-0 overflow-hidden rounded-xl sm:w-36"
                  aria-label={t('admin.properties.actions.preview')}
                >
                  <ImageWithFallback
                    src={sized(p.image, 400)}
                    alt=""
                    showLabel={false}
                    className="aspect-[4/3]"
                    imgClassName="transition-transform duration-700 group-hover:scale-[1.03]"
                  />
                  <span className="absolute right-2 bottom-2 rounded-full bg-black/75 px-2 py-0.5 text-[0.65rem] text-white">
                    {p.images.length}
                  </span>
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={p.status} />
                    {p.is_hidden && <StatusBadge status="hidden" />}
                    <ChannelBadge p={p} post={posts?.get(p.id)} />
                    {!p.images.length && (
                      <span className="rounded-full border border-beige-dark px-2.5 py-0.5 text-xs text-ink-soft">
                        {t('admin.properties.noPhotos')}
                      </span>
                    )}
                    <span className="text-xs text-muted">{formatDate(p.updated_at ?? p.created_at, i18n.resolvedLanguage)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewId(p.id)}
                    className="mt-2 line-clamp-1 text-left font-medium transition-colors hover:text-gold-dark"
                  >
                    {p.title}
                  </button>
                  <p className="mt-0.5 truncate text-sm text-ink-soft">
                    <span className="font-serif text-base text-ink">{formatPrice(p.price, p.listing_type, t)}</span>
                    <span className="mx-2 text-beige-dark">·</span>
                    {placeLabel(p)}
                    <span className="mx-2 text-beige-dark">·</span>
                    {p.seller?.full_name || '—'}
                  </p>
                  {p.status === 'rejected' && p.rejection_reason && (
                    <p className="mt-1.5 line-clamp-1 text-xs text-[#9a3f34]">{p.rejection_reason}</p>
                  )}
                  <ChannelReason p={p} post={posts?.get(p.id)} className="mt-1.5" />
                </div>

                {/* An own listing, or one that can go to the channel, has more buttons: two rows, so the title keeps its width. */}
                <div
                  className={`flex flex-wrap items-center gap-2 sm:flex-col sm:items-end ${
                    wide(p) ? '' : 'lg:flex-row lg:items-center'
                  }`}
                >
                  <button type="button" onClick={() => setPreviewId(p.id)} className="btn btn-ghost px-3.5 py-2 text-xs">
                    <EyeIcon className="h-4 w-4" />
                    {t('admin.properties.actions.preview')}
                  </button>
                  <Actions
                    p={p}
                    busy={busyId === p.id}
                    className={wide(p) ? 'sm:max-w-72 sm:justify-end' : ''}
                    {...actionProps}
                  />
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
          {visible.length > limit && (
            <li className="pt-3 text-center">
              <button type="button" onClick={() => setLimit((n) => n + PAGE_SIZE)} className="btn btn-outline">
                {t('catalog.loadMore')}
              </button>
            </li>
          )}
        </ul>
      )}

      <PreviewModal
        p={preview}
        open={Boolean(preview) && !rejecting && !deleting && !resending}
        onClose={() => setPreviewId(null)}
        busy={busyId === preview?.id}
        {...actionProps}
      />
      <RejectModal
        p={rejecting}
        open={Boolean(rejecting)}
        onClose={() => busyId !== rejecting?.id && setRejecting(null)}
        onSubmit={reject}
        busy={busyId === rejecting?.id}
      />
      <ConfirmModal
        open={Boolean(resending)}
        onClose={() => setResending(null)}
        onConfirm={() => {
          send(resending, { force: true });
          setResending(null);
        }}
        title={t('admin.channel.confirm.title')}
        text={resending ? t('admin.channel.confirm.text', { title: resending.title }) : ''}
        confirmLabel={t('admin.channel.resend')}
      />
      <ConfirmModal
        open={Boolean(deleting)}
        onClose={() => busyId !== deleting?.id && setDeleting(null)}
        onConfirm={remove}
        busy={busyId === deleting?.id}
        danger
        title={t('admin.properties.confirmDelete.title')}
        text={deleting ? t('admin.properties.confirmDelete.text', { title: deleting.title }) : ''}
        confirmLabel={t('admin.properties.actions.delete')}
      />
    </Page>
  );
}
