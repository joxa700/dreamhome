import { Component, lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Page, { Reveal } from '../components/Page';
import NotFound from './NotFound';
import Gallery from '../components/property/Gallery';
import PropertyCard from '../components/property/PropertyCard';
import { amenityIcon } from '../components/property/amenities';
import { PropertyLocation } from '../components/map/LazyMap';
import { Avatar } from '../components/layout/UserMenu';
import ContactSellerModal from '../components/leads/ContactSellerModal';
import ViewingCard from '../components/leads/ViewingCard';
import {
  AreaIcon,
  BedIcon,
  ChevronRightIcon,
  CompareIcon,
  CalculatorIcon,
  CubeIcon,
  HeartIcon,
  MessageIcon,
  PinIcon,
  ShieldIcon,
  SofaIcon,
  StairsIcon,
} from '../components/ui/Icons';
import { fetchProperty, fetchSeller, fetchSimilar } from '../lib/properties';
import { formatArea, formatDate, formatPrice, placeLabel } from '../utils/format';
import { useFavorites } from '../context/FavoritesContext';
import { useCompare } from '../hooks/useCompare';
import { pushRecent } from '../lib/localList';
import { canFurnish } from '../lib/estimate';
import { locate } from '../utils/geo';

// Brings the Interior cart with it: only listings that can be furnished load it.
const FurnishingEstimate = lazy(() => import('../components/estimate/FurnishingEstimate'));

/** The estimate is an extra: if it fails, the listing stays on screen without it. */
class EstimateBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

// Start downloading the tour (and three.js) as soon as the visitor reaches for the button.
const preloadTour = () => import('./PropertyTour').then((m) => m.preloadScene());

function DetailSkeleton() {
  return (
    <div className="container-lux py-10 lg:py-14" aria-hidden>
      <div className="h-4 w-64 animate-pulse rounded bg-beige/70" />
      <div className="mt-6 h-10 w-2/3 animate-pulse rounded bg-beige/70" />
      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_22rem]">
        <div className="aspect-[16/10] animate-pulse rounded-3xl bg-beige/70" />
        <div className="h-80 animate-pulse rounded-3xl bg-beige/60" />
      </div>
    </div>
  );
}

function Fact({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface text-gold-dark">
        <Icon className="h-5 w-5" />
      </span>
      <div>
        <p className="text-xs text-muted">{label}</p>
        <p className="font-medium text-ink">{value}</p>
      </div>
    </div>
  );
}

export default function PropertyDetail() {
  const { id } = useParams();
  const { t, i18n } = useTranslation();
  const favorites = useFavorites();
  const compare = useCompare();

  const [property, setProperty] = useState(undefined); // undefined = loading, null = not found
  const [seller, setSeller] = useState(null);
  const [similar, setSimilar] = useState([]);
  const [error, setError] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [estimateFor, setEstimateFor] = useState(null); // id of the listing whose estimate is on screen
  const onEstimateReady = useCallback(() => setEstimateFor(id), [id]);

  useEffect(() => {
    let alive = true;
    setProperty(undefined);
    setSeller(null);
    setSimilar([]);
    setError(false);

    fetchProperty(id)
      .then((p) => {
        if (!alive) return;
        setProperty(p);
        if (!p) return;
        pushRecent(p);
        fetchSeller(p.seller_id)
          .then((s) => alive && setSeller(s))
          .catch(() => {});
        fetchSimilar(p)
          .then((list) => alive && setSimilar(list))
          .catch(() => {});
      })
      .catch(() => alive && setError(true));

    return () => {
      alive = false;
    };
  }, [id]);

  useEffect(() => {
    if (!property) return;
    const prev = document.title;
    document.title = `${property.title} — ${t('app.name')}`;
    return () => {
      document.title = prev;
    };
  }, [property, t]);

  if (error) {
    return (
      <Page className="container-lux flex min-h-[50vh] flex-col items-center justify-center py-24 text-center">
        <p className="text-ink-soft">{t('detail.loadError')}</p>
        <Link to="/properties" className="btn btn-outline mt-8">
          {t('detail.back')}
        </Link>
      </Page>
    );
  }
  if (property === undefined) return <DetailSkeleton />;
  if (property === null) return <NotFound />;

  const p = property;
  const liked = favorites.isFavorite(p.id);
  const compared = compare.has(p.id);
  const price = formatPrice(p.price, p.listing_type, t);
  const floorValue =
    p.floor != null && p.total_floors != null
      ? t('detail.floorOf', { floor: p.floor, total: p.total_floors })
      : p.total_floors != null
        ? t('detail.floorsTotal', { count: p.total_floors })
        : '—';

  const rows = [
    [t('detail.fields.title'), p.title],
    [t('detail.fields.price'), price],
    [t('detail.fields.address'), [p.address, placeLabel(p)].filter(Boolean).join(' · ')],
    [t('detail.fields.bedrooms'), p.bedrooms ?? '—'],
    [t('detail.fields.area'), p.area_m2 != null ? t('property.area', { value: formatArea(p.area_m2) }) : '—'],
    [t('detail.fields.floor'), floorValue],
    [t('detail.fields.condition'), p.condition ? t(`property.condition.${p.condition}`) : '—'],
    [t('detail.fields.type'), t(`property.types.${p.property_type}`)],
    [t('detail.fields.listing'), t(`property.listing.${p.listing_type}`)],
  ];

  const actions = (
    <div className="space-y-3">
      <button type="button" onClick={() => setContactOpen(true)} className="btn btn-primary w-full py-3.5">
        <MessageIcon className="h-4 w-4" />
        {t('detail.actions.contact')}
      </button>
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => favorites.toggle(p.id)}
          aria-pressed={liked}
          className={`btn px-3 ${liked ? 'border-[#b4483c] bg-[#fbf1ef] text-[#8f3a30]' : 'btn-outline'}`}
        >
          <HeartIcon className={`h-4 w-4 ${liked ? 'fill-current' : ''}`} />
          {liked ? t('detail.actions.favorited') : t('detail.actions.favorite')}
        </button>
        <button
          type="button"
          onClick={() => compare.toggle(p)}
          aria-pressed={compared}
          className={`btn px-3 ${compared ? 'btn-primary' : 'btn-outline'}`}
        >
          <CompareIcon className="h-4 w-4" />
          {compared ? t('detail.actions.compared') : t('detail.actions.compare')}
        </button>
      </div>
      {p.has_3d_tour && (
        <Link
          to={`/properties/${p.id}/tour`}
          onMouseEnter={preloadTour}
          onFocus={preloadTour}
          onTouchStart={preloadTour}
          className="btn btn-gold w-full py-3.5"
        >
          <CubeIcon className="h-4 w-4" />
          {t('detail.actions.tour')}
        </Link>
      )}
    </div>
  );

  return (
    <Page>
      <div className="container-lux py-8 lg:py-12">
        {/* Breadcrumbs */}
        <nav aria-label={t('detail.breadcrumbs')} className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
          <Link to="/" className="transition-colors hover:text-ink">
            {t('nav.home')}
          </Link>
          <ChevronRightIcon className="h-3.5 w-3.5" />
          <Link to="/properties" className="transition-colors hover:text-ink">
            {t('nav.properties')}
          </Link>
          <ChevronRightIcon className="h-3.5 w-3.5" />
          <span className="line-clamp-1 text-ink-soft">{p.title}</span>
        </nav>

        {/* Title */}
        <header className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex flex-wrap gap-2">
              <span className="rounded-full bg-ink px-3 py-1 text-xs font-medium text-on-ink">
                {t(`property.listing.${p.listing_type}`)}
              </span>
              <span className="rounded-full border border-beige-dark px-3 py-1 text-xs font-medium text-ink-soft">
                {t(`property.types.${p.property_type}`)}
              </span>
              {p.has_3d_tour && (
                <span className="inline-flex items-center gap-1 rounded-full bg-gold px-3 py-1 text-xs font-medium text-white">
                  <CubeIcon className="h-3 w-3" />
                  {t('property.tour3d')}
                </span>
              )}
            </div>
            <h1 className="mt-4 text-3xl leading-tight sm:text-5xl">{p.title}</h1>
            <p className="mt-3 flex items-center gap-1.5 text-ink-soft">
              <PinIcon className="h-4 w-4 text-gold" />
              {[p.address, placeLabel(p)].filter(Boolean).join(' · ')}
            </p>
          </div>
          <p className="font-serif text-3xl text-ink sm:text-4xl lg:text-right">{price}</p>
        </header>

        <div className="mt-8 grid gap-10 lg:mt-10 lg:grid-cols-[1fr_22rem] lg:gap-12">
          {/* Main column */}
          <div className="min-w-0 space-y-12">
            <Gallery key={p.id} images={p.images} title={p.title} />

            {/* Key facts */}
            <div className="grid grid-cols-2 gap-5 rounded-3xl bg-beige/50 p-6 sm:grid-cols-4">
              <Fact icon={BedIcon} label={t('detail.fields.bedrooms')} value={p.bedrooms ?? '—'} />
              <Fact
                icon={AreaIcon}
                label={t('detail.fields.area')}
                value={p.area_m2 != null ? t('property.area', { value: formatArea(p.area_m2) }) : '—'}
              />
              <Fact icon={StairsIcon} label={t('detail.fields.floor')} value={floorValue} />
              <Fact
                icon={ShieldIcon}
                label={t('detail.fields.condition')}
                value={p.condition ? t(`property.condition.${p.condition}`) : '—'}
              />
            </div>

            {/* Mobile actions */}
            <div className="lg:hidden">{actions}</div>

            {p.description && (
              <Reveal>
                <h2 className="text-2xl sm:text-3xl">{t('detail.description')}</h2>
                <p className="mt-5 leading-relaxed whitespace-pre-line text-ink-soft">{p.description}</p>
              </Reveal>
            )}

            <Reveal>
              <h2 className="text-2xl sm:text-3xl">{t('detail.details')}</h2>
              <dl className="card-lux mt-5 divide-y divide-beige overflow-hidden">
                {rows.map(([label, value]) => (
                  <div key={label} className="grid grid-cols-[minmax(7rem,40%)_1fr] gap-4 px-5 py-3.5 text-sm sm:px-6">
                    <dt className="text-muted">{label}</dt>
                    <dd className="font-medium text-ink">{value}</dd>
                  </div>
                ))}
              </dl>
            </Reveal>

            {locate(p) && (
              <Reveal>
                <h2 className="text-2xl sm:text-3xl">{t('detail.location')}</h2>
                <p className="mt-2 mb-5 text-sm text-ink-soft">{[p.address, placeLabel(p)].filter(Boolean).join(' · ')}</p>
                <PropertyLocation property={p} />
              </Reveal>
            )}

            <Reveal>
              <ViewingCard key={`viewing-${p.id}`} propertyId={p.id} />
            </Reveal>

            {p.amenities?.length > 0 && (
              <Reveal>
                <h2 className="text-2xl sm:text-3xl">{t('detail.amenities')}</h2>
                <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {p.amenities.map((code) => {
                    const Icon = amenityIcon(code);
                    return (
                      <li
                        key={code}
                        className="flex items-center gap-3 rounded-2xl border border-beige bg-surface px-4 py-3.5 text-sm text-ink"
                      >
                        <Icon className="h-5 w-5 shrink-0 text-gold-dark" />
                        {t(`amenities.${code}`, { defaultValue: code.replace(/_/g, ' ') })}
                      </li>
                    );
                  })}
                </ul>
              </Reveal>
            )}

            {canFurnish(p) && (
              <EstimateBoundary key={`estimate-${p.id}`}>
                <Suspense fallback={null}>
                  <FurnishingEstimate property={p} onReady={onEstimateReady} />
                </Suspense>
              </EstimateBoundary>
            )}
          </div>

          {/* Sidebar */}
          <aside className="space-y-6">
            <div className="card-lux sticky top-28 space-y-6 p-6">
              <div>
                <p className="text-xs text-muted">{t('detail.fields.price')}</p>
                <p className="mt-1 font-serif text-3xl">{price}</p>
                {p.listing_type === 'sale' && (
                  <Link
                    to={`/about?price=${Math.round(Number(p.price) || 0)}#mortgage`}
                    className="group mt-3 inline-flex min-h-11 items-center gap-2 text-sm text-gold-dark transition-colors hover:text-ink"
                  >
                    <CalculatorIcon className="h-4 w-4" />
                    <span className="link-underline">{t('detail.actions.mortgage')}</span>
                  </Link>
                )}
                {estimateFor === p.id && (
                  <a
                    href="#furnishing"
                    className="group mt-1 flex min-h-11 items-center gap-2 text-sm text-gold-dark transition-colors hover:text-ink"
                  >
                    <SofaIcon className="h-4 w-4" />
                    <span className="link-underline">{t('estimate.title')}</span>
                  </a>
                )}
              </div>
              <div className="hidden lg:block">{actions}</div>

              <div className="border-t border-beige pt-6">
                <p className="text-xs text-muted">{t('detail.seller')}</p>
                <div className="mt-4 flex items-center gap-4">
                  <Avatar profile={seller} user={null} size="h-14 w-14" />
                  <div className="min-w-0">
                    <p className="truncate font-medium">{seller?.full_name || t('detail.sellerFallback')}</p>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-gold-dark">
                      <ShieldIcon className="h-3.5 w-3.5" />
                      {t('detail.sellerVerified')}
                    </p>
                  </div>
                </div>
              </div>

              <p className="text-xs text-muted">
                {t('detail.listed', { date: formatDate(p.created_at, i18n.resolvedLanguage) })}
              </p>
            </div>
          </aside>
        </div>

        {/* Similar */}
        {similar.length > 0 && (
          <section className="mt-20 border-t border-beige pt-16 sm:mt-28">
            <Reveal className="mb-10 flex items-end justify-between gap-4">
              <h2 className="text-3xl sm:text-4xl">{t('detail.similar')}</h2>
              <Link to="/properties" className="text-sm text-ink-soft underline-offset-4 hover:text-ink hover:underline">
                {t('home.featured.viewAll')}
              </Link>
            </Reveal>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
              {similar.map((s) => (
                <PropertyCard key={s.id} property={s} />
              ))}
            </div>
          </section>
        )}
      </div>
      <ContactSellerModal property={p} open={contactOpen} onClose={() => setContactOpen(false)} />
    </Page>
  );
}
