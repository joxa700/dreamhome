import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import ImageWithFallback from '../ui/ImageWithFallback';
import { AreaIcon, ArrowRightIcon, BedIcon, CompareIcon, CubeIcon, HeartIcon, PinIcon } from '../ui/Icons';
import { useFavorites } from '../../context/FavoritesContext';
import { useCompare } from '../../hooks/useCompare';
import { photoAlt, photoProps } from '../../lib/images';
import { formatArea, formatPrice, placeLabel } from '../../utils/format';

export function PropertyCardSkeleton() {
  return (
    <div className="card-lux overflow-hidden" aria-hidden>
      <div className="aspect-[4/3] animate-pulse bg-beige/70" />
      <div className="space-y-3 p-5">
        <div className="h-5 w-1/3 animate-pulse rounded bg-beige/80" />
        <div className="h-4 w-4/5 animate-pulse rounded bg-beige/60" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-beige/60" />
        <div className="flex gap-4 pt-2">
          <div className="h-3 w-16 animate-pulse rounded bg-beige/60" />
          <div className="h-3 w-16 animate-pulse rounded bg-beige/60" />
        </div>
      </div>
    </div>
  );
}

/** Heart toggle used on cards and the details page. */
export function FavoriteButton({ liked, onClick, className = 'h-10 w-10 bg-surface/90 backdrop-blur hover:bg-surface' }) {
  const { t } = useTranslation();
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.85 }}
      onClick={onClick}
      aria-pressed={liked}
      aria-label={liked ? t('favorites.remove') : t('property.favorite')}
      title={liked ? t('favorites.remove') : t('property.favorite')}
      className={`flex items-center justify-center rounded-full text-ink transition-colors duration-300 ${className}`}
    >
      <motion.span key={liked ? 'on' : 'off'} initial={{ scale: liked ? 0.6 : 1 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 15 }}>
        <HeartIcon className={`h-[1.15rem] w-[1.15rem] transition-colors ${liked ? 'fill-[#b4483c] text-[#b4483c]' : ''}`} />
      </motion.span>
    </motion.button>
  );
}

export default function PropertyCard({ property, priority = false }) {
  const { t } = useTranslation();
  const favorites = useFavorites();
  const compare = useCompare();
  const liked = favorites.isFavorite(property.id);
  const compared = compare.has(property.id);
  const href = `/properties/${property.id}`;

  return (
    <motion.article
      layout="position"
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="group card-lux flex h-full flex-col overflow-hidden transition-[box-shadow,translate] duration-500 hover:-translate-y-0.5 hover:shadow-[0_24px_60px_-30px_rgba(31,31,31,0.35)]"
    >
      <div className="relative">
        <Link to={href} tabIndex={-1} aria-hidden>
          <ImageWithFallback
            {...photoProps(property.image, 800, '(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw', 960)}
            alt={photoAlt(property.image, property.title, t)}
            loading={priority ? 'eager' : 'lazy'}
            className="aspect-[4/3]"
            imgClassName="transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
          />
        </Link>
        <div className="pointer-events-none absolute top-4 left-4 flex flex-wrap gap-2">
          <span className="rounded-full bg-surface/90 px-3 py-1 text-xs font-medium text-ink backdrop-blur">
            {t(`property.listing.${property.listing_type}`)}
          </span>
          {property.has_3d_tour && (
            <span className="inline-flex items-center gap-1 rounded-full bg-black/85 px-3 py-1 text-xs font-medium text-white backdrop-blur">
              <CubeIcon className="h-3 w-3" />
              {t('property.tour3d')}
            </span>
          )}
        </div>
        <div className="absolute top-3 right-3 flex flex-col gap-2">
          <FavoriteButton liked={liked} onClick={() => favorites.toggle(property.id)} />
          <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            onClick={() => compare.toggle(property)}
            aria-pressed={compared}
            aria-label={compared ? t('compare.remove') : t('compare.add')}
            title={compared ? t('compare.remove') : t('compare.add')}
            className={`flex h-10 w-10 items-center justify-center rounded-full backdrop-blur transition-colors duration-300 ${
              compared ? 'bg-ink text-on-ink' : 'bg-surface/90 text-ink hover:bg-surface'
            }`}
          >
            <CompareIcon className="h-[1.05rem] w-[1.05rem]" />
          </motion.button>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <p className="font-serif text-2xl text-ink">{formatPrice(property.price, property.listing_type, t)}</p>
        <h3 className="mt-2 line-clamp-1 font-sans text-base font-medium text-ink">
          <Link to={href} className="transition-colors hover:text-gold-dark">
            {property.title}
          </Link>
        </h3>
        <p className="mt-1.5 flex items-center gap-1.5 text-sm text-ink-soft">
          <PinIcon className="h-4 w-4 shrink-0 text-muted" />
          <span className="line-clamp-1">{placeLabel(property)}</span>
        </p>

        <div className="mt-5 flex items-center gap-4 border-t border-beige pt-4 text-sm whitespace-nowrap text-ink-soft">
          {property.bedrooms != null && (
            <span className="flex items-center gap-1.5">
              <BedIcon className="h-4 w-4 text-muted" />
              {t('property.rooms', { count: property.bedrooms })}
            </span>
          )}
          {property.area_m2 != null && (
            <span className="flex items-center gap-1.5">
              <AreaIcon className="h-4 w-4 text-muted" />
              {t('property.area', { value: formatArea(property.area_m2) })}
            </span>
          )}
          <Link
            to={href}
            className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-ink transition-colors hover:text-gold-dark"
          >
            {t('property.viewDetails')}
            <ArrowRightIcon className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </motion.article>
  );
}
