import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import Page from '../../../components/Page';
import { EmptyState, FilterTabs, LoadError, PageHeader } from '../../../components/dashboard/DashboardUI';
import { BagIcon, PhoneIcon, PinIcon, SearchIcon } from '../../../components/ui/Icons';
import { useToast } from '../../../components/ui/Toast';
import { OrderItems, OrderNumber, OrderStatusBadge } from '../../../components/orders/OrderParts';
import { isMissingSchema } from '../../../lib/dbErrors';
import { formatUzPhone, notifyLeadsChange } from '../../../lib/leads';
import { fetchFurnitureOrders, ORDER_STATUSES, updateOrderStatus } from '../../../lib/orders';
import { formatDateTime } from '../../../utils/format';

const STATUS_TABS = ['all', ...ORDER_STATUSES];

/** One column of five statuses: the admin picks, RLS decides whether it sticks. */
function StatusPicker({ value, busy, onChange }) {
  const { t } = useTranslation();
  return (
    <div role="radiogroup" aria-label={t('orders.statusLabel')} className="grid gap-1 rounded-2xl border border-beige bg-ivory p-1 sm:grid-cols-5 lg:grid-cols-1">
      {ORDER_STATUSES.map((s) => (
        <button
          key={s}
          type="button"
          role="radio"
          aria-checked={value === s}
          disabled={busy}
          onClick={() => value !== s && onChange(s)}
          className={`min-h-10 rounded-xl px-3 text-left text-xs font-medium transition-colors duration-300 sm:text-center lg:text-left ${
            value === s ? 'bg-ink text-on-ink' : 'text-ink-soft hover:text-ink'
          }`}
        >
          {t(`orders.status.${s}`)}
        </button>
      ))}
    </div>
  );
}

function OrderCard({ order, busy, onStatus }) {
  const { t, i18n } = useTranslation();

  return (
    <motion.li
      layout
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className={`card-lux overflow-hidden ${order.order_status === 'accepted' ? 'border-l-[3px] border-l-gold' : ''}`}
    >
      <div className="flex flex-col gap-5 p-4 sm:p-6 lg:flex-row">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <OrderStatusBadge status={order.order_status} />
            <OrderNumber id={order.id} />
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

          <OrderItems order={order} className="mt-4" />
        </div>

        <div className="flex flex-col gap-3 border-t border-beige pt-4 lg:w-60 lg:justify-start lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
          <a href={`tel:${order.phone}`} className="btn btn-primary px-5 py-2.5 text-xs">
            <PhoneIcon className="h-4 w-4" />
            {t('leads.dashboard.call')}
          </a>
          <StatusPicker value={order.order_status} busy={busy} onChange={(s) => onStatus(order, s)} />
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
    const c = Object.fromEntries(STATUS_TABS.map((k) => [k, 0]));
    c.all = items.length;
    items.forEach((o) => (c[o.order_status] += 1));
    return c;
  }, [items]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, '');
    return items.filter(
      (o) =>
        (status === 'all' || o.order_status === status) &&
        (!q ||
          o.name?.toLowerCase().includes(q) ||
          o.address?.toLowerCase().includes(q) ||
          (Array.isArray(o.items) && o.items.some((it) => it.name?.toLowerCase().includes(q))) ||
          (qDigits.length >= 3 && o.phone.includes(qDigits)))
    );
  }, [items, status, query]);

  const changeStatus = async (order, next) => {
    const prev = order.order_status;
    setBusyId(order.id);
    setItems((list) => list.map((o) => (o.id === order.id ? { ...o, order_status: next } : o)));
    try {
      await updateOrderStatus(order.id, next);
      notifyLeadsChange();
      toast.show(t('orders.toast.status', { status: t(`orders.status.${next}`) }));
    } catch (err) {
      setItems((list) => list.map((o) => (o.id === order.id ? { ...o, order_status: prev } : o)));
      toast.show(t(isMissingSchema(err) ? 'orders.toast.notReady' : 'leads.toast.error'));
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
          label={t('orders.statusLabel')}
          value={status}
          onChange={(key) => setParams(key === 'all' ? {} : { status: key }, { replace: true })}
          tabs={STATUS_TABS.map((key) => ({
            key,
            text: key === 'all' ? t('leads.dashboard.all') : t(`orders.status.${key}`),
            count: loading ? null : counts[key],
          }))}
        />
        <label className="relative block lg:w-80 lg:shrink-0">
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
