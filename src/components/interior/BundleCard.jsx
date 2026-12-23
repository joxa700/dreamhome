import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import ImageWithFallback from '../ui/ImageWithFallback';
import { BagIcon } from '../ui/Icons';
import { localized } from '../../lib/furniture';
import { formatUzs } from '../../utils/format';

export function DiscountTag({ percent, className = '' }) {
  return (
    <span className={`inline-flex rounded-full bg-[#e9f1ea] px-2 py-0.5 text-xs font-medium text-[#3f6b4a] tabular-nums ${className}`}>−{percent}%</span>
  );
}

/** "2 850 000" crossed out next to the price that is really paid. */
export function OldPrice({ value, className = '' }) {
  const { t } = useTranslation();
  return (
    <span className={`text-muted tabular-nums ${className}`}>
      <span className="sr-only">{t('bundles.before')}</span>
      <s>{formatUzs(value, t)}</s>
    </span>
  );
}

/**
 * A bundle: its pieces, what it saves and one button for all of it.
 * `linked`: the pieces lead to their product pages (not from inside the 3D hall).
 */
export default function BundleCard({ bundle, onAdd, linked = true, className = '' }) {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage;
  const text = localized(bundle, 'description', lng);
  return (
    <article className={`card-lux relative flex flex-col p-4 sm:p-5 ${className}`}>
      <ul className="grid auto-cols-fr grid-flow-col gap-2">
        {bundle.items.map(({ product, qty }) => {
          const name = localized(product, 'name', lng);
          const img = (
            <ImageWithFallback src={product.thumbnail_url} alt={name} showLabel={false} className="furn-tile aspect-square w-full rounded-xl" imgClassName="object-contain! p-1.5" />
          );
          return (
            <li key={product.id} title={name} className="relative min-w-0">
              {linked ? <Link to={`/interior/products/${product.id}`}>{img}</Link> : img}
              {qty > 1 && (
                <span className="absolute right-1 bottom-1 rounded-full bg-ink px-1.5 text-[0.65rem] font-medium text-on-ink tabular-nums">×{qty}</span>
              )}
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex items-start justify-between gap-3">
        <h3 className="font-sans text-base font-medium text-ink">{localized(bundle, 'name', lng)}</h3>
        <DiscountTag percent={bundle.discount_percent} className="mt-0.5 shrink-0" />
      </div>
      {text && <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{text}</p>}
      <div className="mt-auto flex flex-wrap items-end justify-between gap-x-4 gap-y-3 pt-4">
        <p>
          <OldPrice value={bundle.list_price} className="block text-xs" />
          <span className="text-lg font-medium whitespace-nowrap text-ink tabular-nums">{formatUzs(bundle.price, t)}</span>
        </p>
        <button type="button" onClick={() => onAdd(bundle)} className="btn btn-primary px-5 py-3">
          <BagIcon className="h-4 w-4" />
          {t('bundles.add')}
        </button>
      </div>
    </article>
  );
}
