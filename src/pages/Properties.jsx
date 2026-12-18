import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import Page, { EASE_LUX } from '../components/Page';
import PropertyCard, { PropertyCardSkeleton } from '../components/property/PropertyCard';
import FiltersPanel from '../components/property/FiltersPanel';
import { CloseIcon, SearchIcon, SlidersIcon } from '../components/ui/Icons';
import { PAGE_SIZE, fetchLocations, searchProperties } from '../lib/properties';
import { EMPTY_FILTERS, SORTS, activeFilterCount, readFilters, toSearchParams } from '../utils/propertyFilters';

function FilterDrawer({ open, onClose, children, footer }) {
  const { t } = useTranslation();

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[90] lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} aria-hidden />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={t('catalog.filters.title')}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.45, ease: EASE_LUX }}
            className="absolute inset-y-0 right-0 flex w-full max-w-sm flex-col bg-ivory shadow-2xl"
          >
            <div className="flex items-center justify-end border-b border-beige px-5 py-3">
              <button
                type="button"
                onClick={onClose}
                aria-label={t('catalog.filters.close')}
                className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-beige"
              >
                <CloseIcon />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-6">{children}</div>
            <div className="border-t border-beige bg-surface p-4">{footer}</div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

export default function Properties() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryKey = searchParams.toString();
  const filters = useMemo(() => readFilters(new URLSearchParams(queryKey)), [queryKey]);
  const activeCount = activeFilterCount(filters);
  const sortId = useId();

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [loadingMore, setLoadingMore] = useState(false);
  const [locations, setLocations] = useState([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const requestId = useRef(0);

  useEffect(() => {
    fetchLocations()
      .then(setLocations)
      .catch(() => setLocations([]));
  }, []);

  // First page whenever the filters (URL) change.
  useEffect(() => {
    const id = ++requestId.current;
    setStatus('loading');
    searchProperties(filters, { offset: 0, limit: PAGE_SIZE })
      .then(({ items: rows, total: count }) => {
        if (id !== requestId.current) return;
        setItems(rows);
        setTotal(count);
        setStatus('ready');
      })
      .catch(() => id === requestId.current && setStatus('error'));
  }, [filters, reloadKey]);

  const loadMore = async () => {
    const id = requestId.current;
    setLoadingMore(true);
    try {
      const { items: rows, total: count } = await searchProperties(filters, { offset: items.length, limit: PAGE_SIZE });
      if (id !== requestId.current) return;
      setItems((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...rows.filter((r) => !seen.has(r.id))];
      });
      setTotal(count);
    } catch {
      /* keep what we have; the button stays available to retry */
    } finally {
      setLoadingMore(false);
    }
  };

  const update = useCallback(
    (patch) => setSearchParams(toSearchParams({ ...filters, ...patch })),
    [filters, setSearchParams]
  );
  const reset = () => setSearchParams(toSearchParams({ ...EMPTY_FILTERS, sort: filters.sort }));
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  const panel = (
    <FiltersPanel
      filters={filters}
      onChange={update}
      onReset={reset}
      locations={locations}
      activeCount={activeCount}
    />
  );

  return (
    <Page>
      <section className="border-b border-beige bg-gradient-to-b from-surface to-ivory">
        <div className="container-lux py-12 sm:py-16">
          <p className="eyebrow">{t('catalog.eyebrow')}</p>
          <h1 className="mt-4 text-4xl sm:text-5xl">{t('catalog.title')}</h1>
          <p className="mt-4 max-w-xl text-ink-soft">{t('catalog.subtitle')}</p>
        </div>
      </section>

      <div className="container-lux grid gap-10 py-10 lg:grid-cols-[17.5rem_1fr] lg:py-14">
        {/* Sidebar filters (laptop) */}
        <aside className="hidden lg:block">
          <div className="card-lux sticky top-28 max-h-[calc(100dvh-8rem)] overflow-y-auto p-6">{panel}</div>
        </aside>

        <div className="min-w-0">
          {/* Toolbar */}
          <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-soft" aria-live="polite">
              {status === 'ready' ? t('catalog.results', { count: total }) : t('common.loading')}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="btn btn-outline px-4 py-2.5 lg:hidden"
              >
                <SlidersIcon className="h-4 w-4" />
                {t('catalog.filters.open')}
                {activeCount > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1.5 text-[0.7rem] text-white">
                    {activeCount}
                  </span>
                )}
              </button>
              <label htmlFor={sortId} className="sr-only">
                {t('catalog.sort.label')}
              </label>
              <select
                id={sortId}
                value={filters.sort}
                onChange={(e) => update({ sort: e.target.value })}
                className="input-lux w-auto py-2.5 pr-9 text-sm"
              >
                {SORTS.map((s) => (
                  <option key={s} value={s}>
                    {t(`catalog.sort.${s}`)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {status === 'loading' ? (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }, (_, i) => (
                <PropertyCardSkeleton key={i} />
              ))}
            </div>
          ) : status === 'error' ? (
            <div className="card-lux flex flex-col items-center gap-5 p-12 text-center">
              <p className="text-ink-soft">{t('catalog.loadError')}</p>
              <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="btn btn-outline">
                {t('catalog.retry')}
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="card-lux flex flex-col items-center px-6 py-16 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-ivory text-gold-dark">
                <SearchIcon className="h-6 w-6" />
              </span>
              <h2 className="mt-6 text-2xl">{t('catalog.empty.title')}</h2>
              <p className="mt-3 max-w-sm text-sm text-ink-soft">{t('catalog.empty.text')}</p>
              {activeCount > 0 && (
                <button type="button" onClick={reset} className="btn btn-primary mt-8">
                  {t('catalog.filters.reset')}
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((p, i) => (
                  <PropertyCard key={p.id} property={p} priority={i < 3} />
                ))}
                {loadingMore &&
                  Array.from({ length: 3 }, (_, i) => <PropertyCardSkeleton key={`more-${i}`} />)}
              </div>

              <div className="mt-12 flex flex-col items-center gap-3">
                <p className="text-xs text-muted">{t('catalog.shown', { shown: items.length, total })}</p>
                {items.length < total && (
                  <button type="button" onClick={loadMore} disabled={loadingMore} className="btn btn-outline px-8">
                    {loadingMore ? t('common.loading') : t('catalog.loadMore')}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      <FilterDrawer
        open={drawerOpen}
        onClose={closeDrawer}
        footer={
          <button type="button" onClick={closeDrawer} className="btn btn-primary w-full">
            {status === 'ready' ? t('catalog.filters.show', { count: total }) : t('common.loading')}
          </button>
        }
      >
        {panel}
      </FilterDrawer>
    </Page>
  );
}
