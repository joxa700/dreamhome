import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import Page, { EASE_LUX, Reveal } from '../components/Page';
import SearchPanel from '../components/home/SearchPanel';
import PropertyCard, { PropertyCardSkeleton } from '../components/property/PropertyCard';
import ImageWithFallback from '../components/ui/ImageWithFallback';
import { ArrowRightIcon, CubeIcon, HomeIcon, PinIcon, ShieldIcon, TagIcon } from '../components/ui/Icons';
import { fetchFeatured, fetchLocations, fetchTypeCounts } from '../lib/properties';
import { SITE_IMAGES, sized } from '../lib/images';
import { PROPERTY_TYPES, toSearchParams, EMPTY_FILTERS } from '../utils/propertyFilters';

const BENEFITS = [
  { key: 'curated', icon: HomeIcon },
  { key: 'verified', icon: ShieldIcon },
  { key: 'tour', icon: CubeIcon },
  { key: 'prices', icon: TagIcon },
];

const catalogUrl = (patch) => {
  const qs = toSearchParams({ ...EMPTY_FILTERS, ...patch }).toString();
  return qs ? `/properties?${qs}` : '/properties';
};

function SectionHeader({ eyebrow, title, action }) {
  return (
    <Reveal className="mb-10 flex flex-col gap-4 sm:mb-14 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="mt-3 text-3xl sm:text-5xl">{title}</h2>
      </div>
      {action}
    </Reveal>
  );
}

const rise = (delay) => ({
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.6, ease: EASE_LUX, delay },
});

export default function Home() {
  const { t } = useTranslation();
  const [featured, setFeatured] = useState(null); // null = loading
  const [typeCounts, setTypeCounts] = useState(null);
  const [locations, setLocations] = useState([]);

  useEffect(() => {
    let alive = true;
    fetchFeatured(6)
      .then((d) => alive && setFeatured(d))
      .catch(() => alive && setFeatured([]));
    fetchTypeCounts()
      .then((d) => alive && setTypeCounts(d))
      .catch(() => alive && setTypeCounts({}));
    fetchLocations()
      .then((d) => alive && setLocations(d))
      .catch(() => alive && setLocations([]));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <Page>
      {/* ------------------------------------------------ Hero */}
      <section className="relative">
        <div className="relative min-h-[40rem] overflow-hidden sm:min-h-[44rem] lg:min-h-[46rem]">
          <div className="absolute inset-0">
            <ImageWithFallback
              src={sized(SITE_IMAGES.hero, 2400)}
              alt=""
              loading="eager"
              fetchPriority="high"
              showLabel={false}
              className="h-full w-full"
            />
          </div>
          <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/35 to-black/70" />

          <div className="container-lux relative flex min-h-[40rem] flex-col justify-center pt-16 pb-56 sm:min-h-[44rem] sm:pb-48 lg:min-h-[46rem] lg:pb-40">
            <motion.p {...rise(0)} className="eyebrow text-gold">
              {t('home.heroEyebrow')}
            </motion.p>
            <motion.h1
              {...rise(0.06)}
              className="mt-5 max-w-4xl text-[2.6rem] leading-[1.05] text-white sm:text-6xl lg:text-7xl"
            >
              {t('home.heroTitle')}
            </motion.h1>
            <motion.p {...rise(0.12)} className="mt-6 max-w-xl text-base leading-relaxed text-white/80 sm:text-lg">
              {t('home.heroSubtitle')}
            </motion.p>
          </div>
        </div>

        <motion.div
          {...rise(0.18)}
          className="container-lux relative z-10 -mt-48 sm:-mt-40 lg:-mt-32"
        >
          <SearchPanel locations={locations} />
        </motion.div>
      </section>

      {/* ------------------------------------------------ Featured */}
      <section className="container-lux py-20 sm:py-28">
        <SectionHeader
          eyebrow={t('home.featured.eyebrow')}
          title={t('home.featured.title')}
          action={
            <Link to="/properties" className="btn btn-outline self-start sm:self-auto">
              {t('home.featured.viewAll')}
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
          }
        />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
          {featured === null
            ? Array.from({ length: 6 }, (_, i) => <PropertyCardSkeleton key={i} />)
            : featured.map((p, i) => (
                <Reveal key={p.id} delay={(i % 3) * 0.08}>
                  <PropertyCard property={p} />
                </Reveal>
              ))}
        </div>
        {featured?.length === 0 && (
          <p className="card-lux p-10 text-center text-sm text-ink-soft">{t('home.featured.empty')}</p>
        )}
      </section>

      {/* ------------------------------------------------ Categories */}
      <section className="border-y border-beige bg-surface">
        <div className="container-lux py-20 sm:py-28">
          <SectionHeader eyebrow={t('home.categories.eyebrow')} title={t('home.categories.title')} />
          <div className="grid gap-5 md:grid-cols-3 lg:gap-8">
            {PROPERTY_TYPES.map((type, i) => (
              <Reveal key={type} delay={i * 0.1}>
                <Link
                  to={catalogUrl({ type })}
                  className="group relative block overflow-hidden rounded-3xl"
                >
                  <ImageWithFallback
                    src={sized(SITE_IMAGES[type], 900)}
                    alt={t(`property.types.${type}`)}
                    className="aspect-[4/5] sm:aspect-[3/4]"
                    imgClassName="transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-6 text-white sm:p-8">
                    <div>
                      <h3 className="text-3xl">{t(`property.typesPlural.${type}`)}</h3>
                      <p className="mt-1 text-sm text-white/75">
                        {typeCounts ? t('common.listings', { count: typeCounts[type] ?? 0 }) : '…'}
                      </p>
                    </div>
                    <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/40 transition-colors duration-300 group-hover:border-white group-hover:bg-surface group-hover:text-ink">
                      <ArrowRightIcon className="h-4 w-4" />
                    </span>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ Popular locations */}
      {locations.length > 0 && (
        <section className="container-lux py-20 sm:py-28">
          <SectionHeader eyebrow={t('home.locations.eyebrow')} title={t('home.locations.title')} />
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {locations.slice(0, 6).map((loc, i) => (
              <Reveal key={loc.city} delay={i * 0.08}>
                <div className="card-lux h-full p-6 sm:p-7">
                  <Link to={catalogUrl({ city: loc.city })} className="group flex items-start justify-between gap-4">
                    <div>
                      <h3 className="flex items-center gap-2 text-2xl transition-colors group-hover:text-gold-dark">
                        <PinIcon className="h-5 w-5 text-gold" />
                        {loc.city}
                      </h3>
                      <p className="mt-1 text-sm text-ink-soft">{t('common.listings', { count: loc.count })}</p>
                    </div>
                    <ArrowRightIcon className="mt-2 h-4 w-4 text-muted transition-transform duration-300 group-hover:translate-x-1 group-hover:text-ink" />
                  </Link>
                  {loc.districts.length > 0 && (
                    <ul className="mt-5 flex flex-wrap gap-2 border-t border-beige pt-5">
                      {loc.districts.map((d) => (
                        <li key={d.district}>
                          <Link
                            to={catalogUrl({ city: loc.city, district: d.district })}
                            className="inline-flex items-center gap-1.5 rounded-full border border-beige bg-ivory px-3 py-1.5 text-sm text-ink-soft transition-colors hover:border-ink hover:text-ink"
                          >
                            {d.district}
                            <span className="text-xs text-muted">{d.count}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* ------------------------------------------------ Why DREAMHOME */}
      <section className="border-t border-beige bg-surface">
        <div className="container-lux py-20 sm:py-28">
          <Reveal className="max-w-2xl">
            <p className="eyebrow">{t('home.why.eyebrow')}</p>
            <h2 className="mt-3 text-3xl sm:text-5xl">{t('home.why.title')}</h2>
          </Reveal>
          <ol className="mt-12 grid gap-x-8 gap-y-10 sm:mt-16 sm:grid-cols-2 lg:grid-cols-4">
            {BENEFITS.map(({ key, icon: Icon }, i) => (
              <Reveal as="li" key={key} delay={i * 0.06} className="border-t border-beige-dark pt-6">
                <div className="flex items-center justify-between text-muted">
                  <span className="font-serif text-lg text-gold-dark tabular-nums">0{i + 1}</span>
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-5 text-xl">{t(`home.why.items.${key}.title`)}</h3>
                <p className="mt-3 text-sm leading-relaxed text-ink-soft">{t(`home.why.items.${key}.text`)}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* ------------------------------------------------ CTA */}
      <section className="container-lux py-20 sm:py-28">
        <Reveal className="relative overflow-hidden rounded-3xl bg-band px-8 py-16 text-center text-white sm:px-16 sm:py-20">
          <p className="eyebrow text-gold">{t('app.name')}</p>
          <h2 className="mt-4 text-3xl sm:text-5xl">{t('home.cta.title')}</h2>
          <p className="mx-auto mt-5 max-w-xl leading-relaxed text-white/70">{t('home.cta.text')}</p>
          <Link to="/properties" className="btn btn-gold mt-10 px-8 py-4">
            {t('home.cta.button')}
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </Reveal>
      </section>
    </Page>
  );
}
