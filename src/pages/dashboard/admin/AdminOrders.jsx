import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import Page from '../../../components/Page';
import { EmptyState, FilterTabs, LoadError, PageHeader } from '../../../components/dashboard/DashboardUI';
import { BagIcon, PhoneIcon, PinIcon, SearchIcon } from '../../../components/ui/Icons';
import { useToast } from '../../../components/ui/Toast';
import { LeadStatusBadge, StatusSwitch } from '../LeadsPage';
import { fetchFurnitureOrders } from '../../../lib/furniture';
import { formatUzPhone, LEAD_STATUSES, notifyLeadsChange, updateLeadStatus } from '../../../lib/leads';
import { formatDateTime, formatUzs } from '../../../utils/format';

const STATUS_TABS = ['all', ...LEAD_STATUSES];

function OrderCard({ order, busy, onStatus }) {
  const { t, i18n } = useTranslation();
  const items = Array.isArray(order.items) ? order.items : [];
  const qty = items.reduce((n, it) => n + (Number(it.qty) || 0), 0);

  return (
    <motion.li
      layout
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className={`card-lux overflow-hidden ${order.status === 'new' ? 'border-l-[3px] border-l-gold' : ''}`}
    >
      <div className="flex flex-col gap-5 p-4 sm:p-6 lg:flex-row">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <LeadStatusBadge status={order.status} />
            <span className="text-xs text-muted">{formatDateTime(order.created_at, i18n.resolvedLanguage)}</span>
          </div>

          <div className="mt-4 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-4">
            <p className="text-lg font-medium text-ink">{order.name}</p>
            <a href={`tel:${order.phone}`} className="link-underline self-start text-sm text-gold-dark tabular-nums hover:text-ink">
              {formatUzPhone(order.phone)}
            </a>
          </div>

          {order.address && (
            <p className="mt-3 flex items-start gap-2 text-sm leading-relaxed text-ink">
              <PinIcon className="mt-0.5 h-4 w-4 shrink-0 text-gold-dark" />
              <span>
                <span className="sr-only">{t('admin.orders.address')}: </span>
                {order.address}
              </span>
            </p>
          )}
          {order.message && (
            <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-ink-soft">
              <span className="text-muted">{t('admin.orders.comment')}: </span>
              {order.message}
            </p>
          )}

          <div className="mt-4 overflow-hidden rounded-2xl border border-beige">
            <ul className="divide-y divide-beige">
              {items.map((it, i) => {
                const price = Number(it.price) || 0;
                const n = Number(it.qty) || 0;
                return (
                  <li key={`${it.product_id}-${i}`} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 px-4 py-3 text-sm">
                    <p className="min-w-0 font-medium text-ink">{it.name || '—'}</p>
                    <p className="text-right whitespace-nowrap tabular-nums">{formatUzs(price * n, t)}</p>
                    <p className="flex items-center gap-1.5 text-xs text-muted">
                      {it.variant_hex && (
                        <span className="h-3 w-3 shrink-0 rounded-full border border-black/10" style={{ backgroundColor: it.variant_hex }} aria-hidden />
                      )}
                      {[it.variant, t('admin.orders.qtyPrice', { qty: n, price: formatUzs(price, t) })].filter(Boolean).join(' · ')}
                    </p>
                  </li>
                );
              })}
            </ul>
            <div className="flex items-baseline justify-between gap-4 bg-ivory px-4 py-3">
              <span className="text-sm text-ink-soft">{t('admin.orders.total', { count: qty })}</span>
              <span className="text-lg font-medium whitespace-nowrap tabular-nums">{formatUzs(order.total_uzs, t)}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-beige pt-4 sm:flex-row sm:items-center sm:justify-between lg:w-60 lg:flex-col lg:items-stretch lg:justify-start lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
          <a href={`tel:${order.phone}`} className="btn btn-primary px-5 py-2.5 text-xs">
            <PhoneIcon className="h-4 w-4" />
            {t('leads.dashboard.call')}
          </a>
          <StatusSwitch value={order.status} busy={busy} onChange={(s) => onStatus(order, s)} />
        </div>
      </div>
    </motion.li>
  );
}

/** Admin → Buyurtmalar: furniture orders from the DREAMHOME Interior showroom. */
export default function AdminOrders() {
  const { t } = useTranslation();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const status = STATUS_TABS.includes(params.get('status')) ? params.get('status') : 'all';
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(false);
    fetchFurnitureOrders()
      .then(setItems)
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const c = { all: items.length, new: 0, contacted: 0, closed: 0 };
    items.forEach((o) => (c[o.status] += 1));
    return c;
  }, [items]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, '');
    return items.filter(
      (o) =>
        (status === 'all' || o.status === status) &&
        (!q ||
          o.name?.toLowerCase().includes(q) ||
          o.address?.toLowerCase().includes(q) ||
          (Array.isArray(o.items) && o.items.some((it) => it.name?.toLowerCase().includes(q))) ||
          (qDigits.length >= 3 && o.phone.includes(qDigits)))
    );
  }, [items, status, query]);

  const changeStatus = async (order, next) => {
    const prev = order.status;
    setBusyId(order.id);
    setItems((list) => list.map((o) => (o.id === order.id ? { ...o, status: next } : o)));
    try {
      await updateLeadStatus(order.id, next);
      notifyLeadsChange();
      toast.show(t('leads.toast.status', { status: t(`leads.status.${next}`) }));
    } catch {
      setItems((list) => list.map((o) => (o.id === order.id ? { ...o, status: prev } : o)));
      toast.show(t('leads.toast.error'));
    } finally {
      setBusyId(null);
    }
  };

  const filtered = status !== 'all' || query.trim();

  return (
    <Page className="space-y-7">
      <PageHeader eyebrow={t('interior.brand')} title={t('admin.orders.title')} subtitle={t('admin.orders.subtitle')} />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <FilterTabs
          label={t('leads.dashboard.statusLabel')}
          value={status}
          onChange={(key) => setParams(key === 'all' ? {} : { status: key }, { replace: true })}
          tabs={STATUS_TABS.map((key) => ({
            key,
            text: key === 'all' ? t('leads.dashboard.all') : t(`leads.status.${key}`),
            count: loading ? null : counts[key],
          }))}
        />
        <label className="relative block lg:w-80">
          <span className="sr-only">{t('admin.orders.search')}</span>
          <SearchIcon className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('admin.orders.search')}
            className="input-lux pl-11"
          />
        </label>
      </div>

      {error ? (
        <LoadError onRetry={load} />
      ) : loading ? (
        <div className="space-y-3" aria-hidden>
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="card-lux h-48 animate-pulse" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={BagIcon}
          title={filtered ? t('admin.orders.emptyFiltered') : t('admin.orders.empty.title')}
          text={filtered ? null : t('admin.orders.empty.text')}
        />
      ) : (
        <ul className="space-y-3">
          <AnimatePresence initial={false}>
            {visible.map((o) => (
              <OrderCard key={o.id} order={o} busy={busyId === o.id} onStatus={changeStatus} />
            ))}
          </AnimatePresence>
        </ul>
      )}
    </Page>
  );
}
