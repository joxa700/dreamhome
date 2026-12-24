import { useTranslation } from 'react-i18next';
import { formatDay, formatPrice, formatRate, formatUsd, formatUzs } from '../../utils/format';

function Row({ label, value, sub, strong = false }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className={`min-w-0 text-sm ${strong ? 'font-medium text-ink' : 'text-ink-soft'}`}>{label}</dt>
      <dd className="shrink-0 text-right tabular-nums">
        <span className={`block whitespace-nowrap ${strong ? 'font-medium text-ink' : 'text-sm text-ink'}`}>{value}</span>
        {sub && <span className="block text-xs whitespace-nowrap text-muted">{sub}</span>}
      </dd>
    </div>
  );
}

/**
 * Home, furniture, bundle discount and the approximate total, with the rate it
 * was converted at. A rental has no total: rent is monthly, furniture is not.
 * `summary`: summarize() or savedSummary() of lib/estimate.js.
 */
export default function EstimateSummary({ summary, className = '' }) {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage;
  const { homeUsd, listingType, furniture, rate } = summary;
  const rent = listingType === 'rent';
  const about = (text) => t('estimate.about', { value: text });

  return (
    <div className={className}>
      <dl className="space-y-3">
        <Row
          label={t(rent ? 'estimate.sum.rent' : 'estimate.sum.home')}
          value={formatPrice(homeUsd, listingType, t)}
          sub={!rent && rate && about(formatUzs(summary.home_uzs, t))}
          strong={rent}
        />
        {rent && <div className="border-t border-beige-dark" aria-hidden />}
        {furniture.discount > 0 && (
          <>
            <Row label={t('estimate.sum.list')} value={formatUzs(furniture.list, t)} />
            <Row label={t('estimate.sum.discount')} value={<span className="text-[#3f6b4a]">−{formatUzs(furniture.discount, t)}</span>} />
          </>
        )}
        <Row
          label={t(rent ? 'estimate.sum.furnitureOnce' : 'estimate.sum.furniture', { count: furniture.pieces })}
          value={formatUzs(furniture.total, t)}
          sub={rate && about(formatUsd(summary.furniture_usd))}
          strong
        />
        {summary.total_uzs != null && (
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-beige-dark pt-4">
            <dt className="font-medium text-ink">{t('estimate.sum.total')}</dt>
            <dd className="ml-auto text-right tabular-nums">
              <span className="block font-serif text-2xl whitespace-nowrap text-ink sm:text-3xl">{about(formatUzs(summary.total_uzs, t))}</span>
              <span className="mt-1 block text-sm whitespace-nowrap text-ink-soft">{about(formatUsd(summary.total_usd))}</span>
            </dd>
          </div>
        )}
      </dl>
      <div className="mt-4 space-y-1 text-xs leading-relaxed text-muted">
        {rate && <p>{t('estimate.rate', { rate: formatRate(rate.usd_uzs, lng), date: formatDay(rate.rate_date, lng) })}</p>}
        <p>{t(rent ? 'estimate.note.rent' : rate ? 'estimate.note.sale' : 'estimate.note.noRate')}</p>
      </div>
    </div>
  );
}
