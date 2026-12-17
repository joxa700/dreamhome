import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import ImageWithFallback from '../ui/ImageWithFallback';
import { AreaIcon, ArrowRightIcon, BedIcon, CubeIcon, HeartIcon, PinIcon } from '../ui/Icons';
import { sized } from '../../lib/images';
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

export default function PropertyCard({ property, priority = false }) {
  const { t } = useTranslation();
  const [liked, setLiked] = useState(false); // visual only — favorites are wired on day 3
  const href = `/properties/${property.id}`;

  return (
    <motion.article
      layout="position"
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="group card-lux flex h-full flex-col overflow-hidden transition-shadow duration-500 hover:shadow-[0_24px_60px_-30px_rgba(31,31,31,0.35)]"
    >
      <div className="relative">
        <Link to={href} tabIndex={-1} aria-hidden>
          <ImageWithFallback
            src={sized(property.image, 800)}
            alt={property.title}
            loading={priority ? 'eager' : 'lazy'}
            className="aspect-[4/3]"
            imgClassName="transition-transform duration-[1.2s] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06]"
          />
        </Link>
        <div className="pointer-events-none absolute top-4 left-4 flex flex-wrap gap-2">
          <span className="rounded-full bg-white/90 px-3 py-1 text-[0.65rem] font-medium tracking-[0.18em] text-ink uppercase backdrop-blur">
            {t(`property.listing.${property.listing_type}`)}
          </span>
          {property.has_3d_tour && (
            <span className="inline-flex items-center gap-1 rounded-full bg-ink/85 px-3 py-1 text-[0.65rem] font-medium tracking-[0.18em] text-white uppercase backdrop-blur">
              <CubeIcon className="h-3 w-3" />
              {t('property.tour3d')}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setLiked((v) => !v)}
          aria-pressed={liked}
          aria-label={t('property.favorite')}
          className="absolute top-3 right-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-ink backdrop-blur transition-all duration-300 hover:scale-110"
        >
          <HeartIcon className={`h-[1.15rem] w-[1.15rem] transition-colors ${liked ? 'fill-[#b4483c] text-[#b4483c]' : ''}`} />
        </button>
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

        <div className="mt-5 flex items-center gap-5 border-t border-beige pt-4 text-sm text-ink-soft">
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
            className="ml-auto inline-flex items-center gap-1 text-xs font-medium tracking-wide text-ink uppercase transition-colors hover:text-gold-dark"
          >
            {t('property.viewDetails')}
            <ArrowRightIcon className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </motion.article>
  );
}
