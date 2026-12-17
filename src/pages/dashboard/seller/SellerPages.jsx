import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import Page from '../../../components/Page';
import ImageWithFallback from '../../../components/ui/ImageWithFallback';
import {
  ConfirmModal,
  EmptyState,
  FilterTabs,
  LoadError,
  PageHeader,
  StatCard,
  StatusBadge,
} from '../../../components/dashboard/DashboardUI';
import {
  ArrowRightIcon,
  CheckIcon,
  EyeIcon,
  EyeOffIcon,
  ListIcon,
  PlusIcon,
  ShieldIcon,
} from '../../../components/ui/Icons';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../components/ui/Toast';
import { deleteProperty, displayStatus, fetchMyProperties, setHidden } from '../../../lib/listings';
import { sized } from '../../../lib/images';
import { formatDate, formatPrice, placeLabel } from '../../../utils/format';

const BUCKETS = ['pending', 'approved', 'rejected', 'hidden'];
const BUCKET_ICONS = { pending: ShieldIcon, approved: CheckIcon, rejected: ListIcon, hidden: EyeOffIcon };

function useMyProperties() {
  const { user } = useAuth();
  const [state, setState] = useState({ loading: true, error: false, items: [] });

  const load = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: false }));
    fetchMyProperties(user.id)
      .then((items) => setState({ loading: false, error: false, items }))
      .catch(() => setState({ loading: false, error: true, items: [] }));
  }, [user.id]);

  useEffect(() => {
    load();
  }, [load]);

  return { ...state, setItems: (fn) => setState((s) => ({ ...s, items: fn(s.items) })), reload: load };
}

function countByBucket(items) {
  const c = { all: items.length, pending: 0, approved: 0, rejected: 0, hidden: 0 };
  items.forEach((p) => (c[displayStatus(p)] += 1));
  return c;
}

/* ------------------------------------------------------------ overview */

export function SellerOverview() {
  const { t, i18n } = useTranslation();
  const { profile, user } = useAuth();
  const { items, loading, error, reload } = useMyProperties();
  const counts = useMemo(() => countByBucket(items), [items]);

  return (
    <Page className="space-y-10">
      <PageHeader
        eyebrow={t('roles.seller')}
        title={t('dashboard.welcome', { name: profile?.full_name || user?.email })}
        subtitle={t('dashboard.seller.subtitle')}
        action={
          <Link to="/seller/properties/new" className="btn btn-gold">
            <PlusIcon className="h-4 w-4" />
            {t('dashboard.seller.nav.add')}
          </Link>
        }
      />

      {error ? (
        <LoadError onRetry={reload} />
      ) : (
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {BUCKETS.map((b) => (
            <StatCard
              key={b}
              label={t(`listing.status.${b}`)}
              value={counts[b]}
              loading={loading}
              icon={BUCKET_ICONS[b]}
              accent={b === 'pending' && counts.pending > 0}
              to={`/seller/properties?status=${b}`}
            />
          ))}
        </div>
      )}

      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-2xl sm:text-3xl">{t('seller.latest')}</h2>
          {items.length > 0 && (
            <Link to="/seller/properties" className="link-underline inline-flex items-center gap-1 text-sm text-ink-soft hover:text-ink">
              {t('home.featured.viewAll')}
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
          )}
        </div>
        {!loading && !error && items.length === 0 ? (
          <EmptyState
            icon={ListIcon}
            title={t('seller.empty.title')}
            text={t('seller.empty.text')}
            action={
              <Link to="/seller/properties/new" className="btn btn-primary">
                <PlusIcon className="h-4 w-4" />
                {t('dashboard.seller.nav.add')}
              </Link>
            }
          />
        ) : (
          <ul className="card-lux divide-y divide-beige overflow-hidden">
            {(loading ? [] : items.slice(0, 5)).map((p) => (
              <li key={p.id}>
                <Link
                  to={`/seller/properties/${p.id}/edit`}
                  className="group flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-ivory/70 sm:px-5"
                >
                  <ImageWithFallback src={sized(p.image, 200)} alt="" showLabel={false} className="h-12 w-16 shrink-0 rounded-lg" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{p.title}</p>
                    <p className="truncate text-xs text-muted">
                      {formatPrice(p.price, p.listing_type, t)} · {formatDate(p.updated_at ?? p.created_at, i18n.resolvedLanguage)}
                    </p>
                  </div>
                  <StatusBadge status={displayStatus(p)} />
                </Link>
              </li>
            ))}
            {loading &&
              Array.from({ length: 3 }, (_, i) => (
                <li key={i} className="flex items-center gap-4 px-5 py-3.5" aria-hidden>
                  <span className="h-12 w-16 animate-pulse rounded-lg bg-beige/70" />
                  <span className="h-4 flex-1 animate-pulse rounded bg-beige/60" />
                </li>
              ))}
          </ul>
        )}
      </section>
    </Page>
  );
}

/* --------------------------------------------------------- my listings */

function ListingRow({ p, busy, onToggleHidden, onDelete }) {
  const { t, i18n } = useTranslation();
  const status = displayStatus(p);
  const isPublic = p.status === 'approved' && !p.is_hidden;

  return (
    <motion.li
      layout
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, height: 0 }}
      className="card-lux overflow-hidden"
    >
      <div className="flex flex-col gap-5 p-4 sm:flex-row sm:p-5">
        <Link to={`/seller/properties/${p.id}/edit`} className="group block shrink-0 overflow-hidden rounded-2xl sm:w-48">
          <ImageWithFallback
            src={sized(p.image, 500)}
            alt={p.title}
            className="aspect-[4/3]"
            imgClassName="transition-transform duration-700 group-hover:scale-[1.03]"
          />
        </Link>

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={status} />
            {p.is_hidden && <StatusBadge status={p.status} />}
            <span className="text-xs text-muted">
              {t('seller.updated', { date: formatDate(p.updated_at ?? p.created_at, i18n.resolvedLanguage) })}
            </span>
          </div>
          <h3 className="mt-3 line-clamp-1 font-sans text-base font-medium">{p.title}</h3>
          <p className="mt-1 text-sm text-ink-soft">
            <span className="font-serif text-lg text-ink">{formatPrice(p.price, p.listing_type, t)}</span>
            <span className="mx-2 text-beige-dark">·</span>
            {placeLabel(p)}
          </p>

          {p.status === 'rejected' && p.rejection_reason && (
            <div className="mt-4 rounded-xl border border-[#e7c3bd] bg-[#fbf1ef] px-4 py-3 text-sm text-[#8f3a30]">
              <p className="text-xs font-medium tracking-[0.12em] uppercase">{t('seller.rejectionReason')}</p>
              <p className="mt-1 leading-relaxed whitespace-pre-line">{p.rejection_reason}</p>
              <p className="mt-2 text-xs text-[#8f3a30]/80">{t('seller.rejectionHint')}</p>
            </div>
          )}
          {p.status === 'pending' && <p className="mt-3 text-xs text-muted">{t('seller.pendingHint')}</p>}

          <div className="mt-auto flex flex-wrap gap-2 pt-4">
            <Link to={`/seller/properties/${p.id}/edit`} className="btn btn-outline px-4 py-2 text-xs">
              {t('seller.actions.edit')}
            </Link>
            <button type="button" disabled={busy} onClick={() => onToggleHidden(p)} className="btn btn-ghost px-4 py-2 text-xs">
              {p.is_hidden ? <EyeIcon className="h-4 w-4" /> : <EyeOffIcon className="h-4 w-4" />}
              {p.is_hidden ? t('seller.actions.show') : t('seller.actions.hide')}
            </button>
            {isPublic && (
              <Link to={`/properties/${p.id}`} className="btn btn-ghost px-4 py-2 text-xs">
                {t('seller.actions.view')}
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </Link>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => onDelete(p)}
              className="btn px-4 py-2 text-xs text-[#a2473c] hover:bg-[#fbf1ef] sm:ml-auto"
            >
              {t('seller.actions.delete')}
            </button>
          </div>
        </div>
      </div>
    </motion.li>
  );
}

export function SellerProperties() {
  const { t } = useTranslation();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const tab = ['all', ...BUCKETS].includes(params.get('status')) ? params.get('status') : 'all';
  const { items, loading, error, reload, setItems } = useMyProperties();
  const [busyId, setBusyId] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const counts = useMemo(() => countByBucket(items), [items]);
  const visible = tab === 'all' ? items : items.filter((p) => displayStatus(p) === tab);

  const toggleHidden = async (p) => {
    setBusyId(p.id);
    try {
      const saved = await setHidden(p.id, !p.is_hidden);
      setItems((list) => list.map((x) => (x.id === p.id ? { ...x, ...saved } : x)));
      toast.show(t(saved.is_hidden ? 'seller.toast.hidden' : 'seller.toast.shown'));
    } catch {
      toast.show(t('seller.toast.error'));
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await deleteProperty(toDelete);
      setItems((list) => list.filter((x) => x.id !== toDelete.id));
      toast.show(t('seller.toast.deleted'));
      setToDelete(null);
    } catch {
      toast.show(t('seller.toast.error'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Page className="space-y-7">
      <PageHeader
        eyebrow={t('roles.seller')}
        title={t('dashboard.seller.nav.listings')}
        subtitle={t('seller.listSubtitle')}
        action={
          <Link to="/seller/properties/new" className="btn btn-gold">
            <PlusIcon className="h-4 w-4" />
            {t('dashboard.seller.nav.add')}
          </Link>
        }
      />

      <FilterTabs
        label={t('seller.filterLabel')}
        value={tab}
        onChange={(key) => setParams(key === 'all' ? {} : { status: key }, { replace: true })}
        tabs={['all', ...BUCKETS].map((key) => ({
          key,
          text: key === 'all' ? t('admin.users.filters.all') : t(`listing.status.${key}`),
          count: loading ? null : counts[key],
        }))}
      />

      {error ? (
        <LoadError onRetry={reload} />
      ) : loading ? (
        <div className="space-y-4" aria-hidden>
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="card-lux h-44 animate-pulse bg-white" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={ListIcon}
          title={tab === 'all' ? t('seller.empty.title') : t('seller.emptyTab')}
          text={tab === 'all' ? t('seller.empty.text') : null}
          action={
            tab === 'all' && (
              <Link to="/seller/properties/new" className="btn btn-primary">
                <PlusIcon className="h-4 w-4" />
                {t('dashboard.seller.nav.add')}
              </Link>
            )
          }
        />
      ) : (
        <ul className="space-y-4">
          <AnimatePresence initial={false}>
            {visible.map((p) => (
              <ListingRow
                key={p.id}
                p={p}
                busy={busyId === p.id}
                onToggleHidden={toggleHidden}
                onDelete={setToDelete}
              />
            ))}
          </AnimatePresence>
        </ul>
      )}

      <ConfirmModal
        open={Boolean(toDelete)}
        onClose={() => !deleting && setToDelete(null)}
        onConfirm={confirmDelete}
        busy={deleting}
        danger
        title={t('seller.confirmDelete.title')}
        text={toDelete ? t('seller.confirmDelete.text', { title: toDelete.title }) : ''}
        confirmLabel={t('seller.actions.delete')}
      />
    </Page>
  );
}
