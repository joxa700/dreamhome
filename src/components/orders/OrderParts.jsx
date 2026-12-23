import { useTranslation } from 'react-i18next';
import { CheckIcon } from '../ui/Icons';
import { ORDER_STEPS } from '../../lib/orders';
import { formatUzs } from '../../utils/format';

/* Pieces of a furniture order shared by "Mening buyurtmalarim" and Admin → Buyurtmalar. */

const STATUS_STYLES = {
  accepted: 'bg-[#f6efe0] text-[#7a5f2b]',
  assembling: 'bg-[#f6efe0] text-[#7a5f2b]',
  on_the_way: 'bg-[#f6efe0] text-[#7a5f2b]',
  delivered: 'bg-[#e9f1ea] text-[#3f6b4a]',
  cancelled: 'bg-[#fbecea] text-[#9a3f34]',
};
const STATUS_DOTS = { delivered: 'bg-[#5c9a6b]', cancelled: 'bg-[#c5594c]' };

export function OrderStatusBadge({ status }) {
  const { t } = useTranslation();
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ${STATUS_STYLES[status]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOTS[status] ?? 'bg-gold'}`} />
      {t(`orders.status.${status}`)}
    </span>
  );
}

/** The same short number the receipt prints. */
export function OrderNumber({ id }) {
  return <span className="text-xs text-muted tabular-nums">#{id.slice(0, 8).toUpperCase()}</span>;
}

/** Accepted → assembling → on the way → delivered. A cancelled order has no bar. */
export function OrderProgress({ status }) {
  const { t } = useTranslation();
  const current = ORDER_STEPS.indexOf(status);
  if (current < 0) return null;
  return (
    <ol className="grid grid-cols-4" aria-label={t('orders.progress')}>
      {ORDER_STEPS.map((step, i) => {
        const done = i < current || status === 'delivered';
        const active = i === current;
        return (
          <li key={step} aria-current={active ? 'step' : undefined} className="relative flex flex-col items-center px-0.5 text-center">
            {i > 0 && (
              <span className="absolute top-[0.8rem] right-1/2 h-0.5 w-full bg-beige" aria-hidden>
                <span
                  className="block h-full origin-left bg-gold transition-transform duration-700 ease-[var(--ease-lux)]"
                  style={{ transform: `scaleX(${i <= current ? 1 : 0})` }}
                />
              </span>
            )}
            <span
              className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full border-2 text-xs font-medium tabular-nums transition-colors duration-500 ${
                done
                  ? 'border-gold bg-gold text-white'
                  : active
                    ? 'border-gold bg-surface text-gold-dark'
                    : 'border-beige bg-surface text-muted'
              }`}
            >
              {done ? <CheckIcon className="h-4 w-4" /> : i + 1}
            </span>
            <span className={`mt-2 text-[0.7rem] leading-tight sm:text-xs ${active ? 'font-medium text-ink' : done ? 'text-ink-soft' : 'text-muted'}`}>
              {t(`orders.status.${step}`)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** The buyer's language when the order has it (orders since migration 012), else the Uzbek snapshot. */
const inLang = (item, field, lng) => item[`${field}_${lng}`] || item[field] || '';

/** Lines of the order as the server priced them, and the total. */
export function OrderItems({ order, className = '' }) {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage;
  const items = Array.isArray(order.items) ? order.items : [];
  const qty = items.reduce((n, it) => n + (Number(it.qty) || 0), 0);
  return (
    <div className={`overflow-hidden rounded-2xl border border-beige ${className}`}>
      <ul className="divide-y divide-beige">
        {items.map((it, i) => {
          const price = Number(it.price) || 0;
          const n = Number(it.qty) || 0;
          return (
            <li key={`${it.product_id}-${i}`} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 px-4 py-3 text-sm">
              <p className="min-w-0 font-medium text-ink">{inLang(it, 'name', lng) || '—'}</p>
              <p className="text-right whitespace-nowrap tabular-nums">{formatUzs(price * n, t)}</p>
              {it.list_price > price && (
                <p className="text-right text-xs whitespace-nowrap text-muted tabular-nums">
                  <span className="sr-only">{t('bundles.before')}</span>
                  <s>{formatUzs(it.list_price * n, t)}</s>
                </p>
              )}
              <p className="col-start-1 row-start-2 flex items-center gap-1.5 text-xs text-muted">
                {it.variant_hex && (
                  <span className="h-3 w-3 shrink-0 rounded-full border border-black/10" style={{ backgroundColor: it.variant_hex }} aria-hidden />
                )}
                {[inLang(it, 'variant', lng), t('admin.orders.qtyPrice', { qty: n, price: formatUzs(price, t) })].filter(Boolean).join(' · ')}
              </p>
              {it.bundle_id && (
                <p className="col-span-2 text-xs text-gold-dark">{t('bundles.inBundle', { name: inLang(it, 'bundle', lng), percent: it.discount_percent })}</p>
              )}
            </li>
          );
        })}
      </ul>
      <div className="flex items-baseline justify-between gap-4 bg-ivory px-4 py-3">
        <span className="text-sm text-ink-soft">{t('admin.orders.total', { count: qty })}</span>
        <span className="text-lg font-medium whitespace-nowrap tabular-nums">{formatUzs(order.total_uzs, t)}</span>
      </div>
    </div>
  );
}
