import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import ImageWithFallback from '../ui/ImageWithFallback';
import { RatingBadge } from '../reviews/Stars';
import { BagIcon } from '../ui/Icons';
import { localized, parseMaterials, variantName } from '../../lib/furniture';
import { formatUzs } from '../../utils/format';

/** A product of the catalogue. The whole card opens it; the bag button puts one piece in the cart. */
export default function FurnitureCard({ product, rating, onAdd, priority = false }) {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage;
  const name = localized(product, 'name', lng);
  const variants = product.variants ?? [];
  const materials = parseMaterials(product.material)
    .map((m) => t(`interior.materials.${m}`, { defaultValue: m }))
    .join(', ');

  return (
    <article className="card-lux card-hover relative flex flex-col overflow-hidden">
      <ImageWithFallback
        src={product.thumbnail_url}
        alt=""
        showLabel={false}
        loading={priority ? 'eager' : 'lazy'}
        className="furn-tile aspect-square w-full"
        imgClassName="object-contain! p-5"
      />
      <div className="flex flex-1 flex-col p-3.5 sm:p-5">
        <h3 className="font-sans text-sm leading-snug font-medium text-ink sm:text-base">
          <Link to={`/interior/products/${product.id}`} className="after:absolute after:inset-0 after:content-['']">
            {name}
          </Link>
        </h3>
        <p className="mt-1 line-clamp-1 text-xs text-muted">{materials}</p>
        <RatingBadge rating={rating} className="mt-1.5" />
        <div className="mt-auto flex items-end justify-between gap-2 pt-4">
          <div className="min-w-0">
            {variants.length > 0 && (
              <ul className="mb-2 flex gap-1.5" aria-label={t('interior.showroom.modal.color')}>
                {variants.slice(0, 5).map((v) => (
                  <li key={v.hex} title={variantName(v, lng)} className="h-3.5 w-3.5 rounded-full border border-black/15 ring-1 ring-beige" style={{ backgroundColor: v.hex }}>
                    <span className="sr-only">{variantName(v, lng)}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-sm font-medium text-ink tabular-nums sm:text-base">{formatUzs(product.price_uzs, t)}</p>
          </div>
          <button
            type="button"
            onClick={() => onAdd(product)}
            aria-label={t('interior.catalog.addOne', { name })}
            title={t('interior.showroom.modal.addToCart')}
            className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-beige-dark bg-surface text-ink transition-colors duration-300 hover:border-ink hover:bg-ink hover:text-on-ink"
          >
            <BagIcon className="h-5 w-5" />
          </button>
        </div>
      </div>
    </article>
  );
}

export function FurnitureCardSkeleton() {
  return (
    <div className="card-lux overflow-hidden" aria-hidden>
      <div className="aspect-square animate-pulse bg-beige/60" />
      <div className="space-y-3 p-5">
        <div className="h-4 w-3/4 animate-pulse rounded bg-beige/70" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-beige/70" />
      </div>
    </div>
  );
}
