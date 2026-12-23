import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Page from '../components/Page';
import BundleCard from '../components/interior/BundleCard';
import CartDock from '../components/interior/CartDock';
import FurnitureCard, { FurnitureCardSkeleton } from '../components/interior/FurnitureCard';
import FurnitureFilters from '../components/interior/FurnitureFilters';
import { EmptyState, LoadError } from '../components/dashboard/DashboardUI';
import FilterDrawer from '../components/ui/FilterDrawer';
import { CubeIcon, RulerIcon, SearchIcon, SlidersIcon } from '../components/ui/Icons';
import { useAddBundle } from '../hooks/useAddBundle';
import { useAddToCart } from '../hooks/useAddToCart';
import { useBundles } from '../hooks/useBundles';
import { useRatings } from '../hooks/useRatings';
import { useCart } from '../context/CartContext';
import { fetchShowroomProducts } from '../lib/furniture';
import {
  EMPTY_FURNITURE_FILTERS,
  filterFurniture,
  furnitureFilterCount,
  furnitureOptions,
  furnitureSearchParams,
  FURNITURE_SORTS,
  readFurnitureFilters,
} from '../utils/furnitureFilters';

const GRID = 'grid grid-cols-2 gap-3 sm:gap-6 xl:grid-cols-3';

/** /interior — the showroom's furniture as a plain list: search, filters, sorting. */
export default function FurnitureCatalog() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const key = params.toString();
  const filters = useMemo(() => readFurnitureFilters(new URLSearchParams(key)), [key]);
  const active = furnitureFilterCount(filters);
  const { sync } = useCart();
  const addToCart = useAddToCart();
  const addBundle = useAddBundle();
  const bundles = useBundles();
  const { ratings } = useRatings();
  const [products, setProducts] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [drawer, setDrawer] = useState(false);
  const ids = { q: useId(), sort: useId() };

  useEffect(() => {
    let alive = true;
    setFailed(false);
    fetchShowroomProducts()
      .then((list) => {
        if (!alive) return;
        setProducts(list);
        sync(list);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [sync, attempt]);

  const options = useMemo(() => furnitureOptions(products ?? []), [products]);
  const visible = useMemo(() => filterFurniture(products ?? [], filters), [products, filters]);

  // Typing replaces the address, so Back leaves the page instead of undoing letters.
  const update = useCallback((patch) => setParams(furnitureSearchParams({ ...filters, ...patch }), { replace: true }), [filters, setParams]);
  const reset = () => setParams(furnitureSearchParams({ ...EMPTY_FURNITURE_FILTERS, sort: filters.sort }), { replace: true });
  const closeDrawer = useCallback(() => setDrawer(false), []);

  const panel = (
    <>
      <div className="mb-5 flex min-h-7 items-center justify-between">
        <h2 className="text-xl">{t('catalog.filters.title')}</h2>
        {active > 0 && (
          <button type="button" onClick={reset} className="text-sm text-ink-soft underline-offset-4 transition-colors hover:text-ink hover:underline">
            {t('catalog.filters.reset')} ({active})
          </button>
        )}
      </div>
      <FurnitureFilters filters={filters} options={options} onChange={update} />
    </>
  );

  return (
    <Page>
      <section className="border-b border-beige bg-gradient-to-b from-surface to-ivory">
        <div className="container-lux flex flex-col gap-6 py-10 sm:flex-row sm:items-end sm:justify-between sm:py-14">
          <div>
            <p className="eyebrow">{t('interior.brand')}</p>
            <h1 className="mt-3 text-4xl sm:text-5xl">{t('interior.catalog.title')}</h1>
            <p className="mt-4 max-w-xl text-ink-soft">{t('interior.catalog.subtitle')}</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Link to="/interior/planner" className="btn btn-primary">
              <RulerIcon className="h-4 w-4" />
              {t('planner.open')}
            </Link>
            <Link to="/interior/showroom" className="btn btn-outline">
              <CubeIcon className="h-4 w-4" />
              {t('interior.catalog.toShowroom')}
            </Link>
          </div>
        </div>
      </section>

      {/* only on the untouched catalogue: a search is about single pieces */}
      {bundles.length > 0 && active === 0 && !filters.q && (
        <section id="bundles" className="container-lux scroll-mt-28 pt-8 lg:pt-12">
          <h2 className="text-2xl sm:text-3xl">{t('bundles.title')}</h2>
          <p className="mt-2 max-w-xl text-sm text-ink-soft">{t('bundles.subtitle')}</p>
          <div className="-mx-5 mt-5 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-3 lg:overflow-visible lg:px-0">
            {bundles.map((b) => (
              <BundleCard key={b.id} bundle={b} onAdd={addBundle} className="w-[min(19rem,82vw)] shrink-0 snap-start sm:w-[22rem] lg:w-auto" />
            ))}
          </div>
        </section>
      )}

      <div className="container-lux grid gap-10 py-8 lg:grid-cols-[17.5rem_1fr] lg:py-12">
        <aside className="hidden lg:block">
          <div className="card-lux sticky top-28 max-h-[calc(100dvh-8rem)] overflow-y-auto p-6">{panel}</div>
        </aside>

        <div className="min-w-0">
          <div className="mb-5 flex flex-wrap items-center gap-2 sm:gap-3">
            <div className="relative w-full sm:w-auto sm:min-w-56 sm:flex-1">
              <label htmlFor={ids.q} className="sr-only">
                {t('interior.catalog.search')}
              </label>
              <SearchIcon className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                id={ids.q}
                type="search"
                value={filters.q}
                maxLength={80}
                onChange={(e) => update({ q: e.target.value })}
                placeholder={t('interior.catalog.search')}
                className="input-lux pl-11"
              />
            </div>
            <button type="button" onClick={() => setDrawer(true)} className="btn btn-outline px-4 py-3 lg:hidden">
              <SlidersIcon className="h-4 w-4" />
              {t('catalog.filters.open')}
              {active > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1.5 text-[0.7rem] text-white">{active}</span>
              )}
            </button>
            <label htmlFor={ids.sort} className="sr-only">
              {t('catalog.sort.label')}
            </label>
            <select id={ids.sort} value={filters.sort} onChange={(e) => update({ sort: e.target.value })} className="input-lux w-auto min-w-0 flex-1 text-sm sm:flex-none">
              {FURNITURE_SORTS.map((s) => (
                <option key={s} value={s}>
                  {t(s === 'default' ? 'interior.catalog.sortDefault' : `catalog.sort.${s}`)}
                </option>
              ))}
            </select>
          </div>

          {failed ? (
            <LoadError onRetry={() => setAttempt((n) => n + 1)} />
          ) : !products ? (
            <div className={GRID}>
              {Array.from({ length: 6 }, (_, i) => (
                <FurnitureCardSkeleton key={i} />
              ))}
            </div>
          ) : (
            <>
              <p className="mb-5 text-sm text-ink-soft" aria-live="polite">
                {t('interior.catalog.results', { count: visible.length })}
              </p>
              {visible.length === 0 ? (
                <EmptyState
                  icon={SearchIcon}
                  title={t('catalog.empty.title')}
                  text={t('catalog.empty.text')}
                  action={
                    (active > 0 || filters.q) && (
                      <button type="button" onClick={reset} className="btn btn-primary">
                        {t('catalog.filters.reset')}
                      </button>
                    )
                  }
                />
              ) : (
                <div className={GRID}>
                  {visible.map((p, i) => (
                    <FurnitureCard key={p.id} product={p} rating={ratings?.get(p.id)} onAdd={addToCart} priority={i < 3} />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <FilterDrawer
        open={drawer}
        onClose={closeDrawer}
        footer={
          <button type="button" onClick={closeDrawer} className="btn btn-primary w-full">
            {t('catalog.filters.show', { count: visible.length })}
          </button>
        }
      >
        {panel}
      </FilterDrawer>
      <CartDock />
    </Page>
  );
}
