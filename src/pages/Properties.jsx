import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Page from '../components/Page';
import PropertyCard, { PropertyCardSkeleton } from '../components/property/PropertyCard';
import FiltersPanel from '../components/property/FiltersPanel';
import LazyMap, { ListingsMap } from '../components/map/LazyMap';
import FilterDrawer from '../components/ui/FilterDrawer';
import { GridIcon, MapIcon, SearchIcon, SlidersIcon } from '../components/ui/Icons';
import { PAGE_SIZE, fetchLocations, fetchMapProperties, searchProperties } from '../lib/properties';
import { EMPTY_FILTERS, SORTS, activeFilterCount, readFilters, toSearchParams } from '../utils/propertyFilters';

const VIEWS = [
  ['list', GridIcon],
  ['map', MapIcon],
];

/** The map with what it cannot show: approximate places and listings of unknown cities. */
function MapView({ listings, busy, viewKey }) {
  const { t } = useTranslation();
  const items = useMemo(() => listings.filter((p) => p.place), [listings]);
  const missing = listings.length - items.length;
  return (
    <div>
      <LazyMap className={`h-[68dvh] min-h-96 transition-opacity duration-300 lg:h-[calc(100dvh-13rem)] ${busy ? 'opacity-60' : ''}`}>
        <ListingsMap items={items} viewKey={viewKey} />
      </LazyMap>
      <div className="mt-4 space-y-2 text-sm text-ink-soft">
        {items.some((p) => p.place.level !== 'exact') && (
          <p className="flex items-start gap-3">
            <span aria-hidden className="mt-0.5 h-4 w-8 shrink-0 rounded-full border-[1.5px] border-dashed border-gold-dark bg-surface" />
            {t('map.legend')}
          </p>
        )}
        {missing > 0 && <p>{t('map.missing', { count: missing })}</p>}
      </div>
    </div>
  );
}

export default function Properties() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const view = searchParams.get('view') === 'map' ? 'map' : 'list';
  // Only the filters: switching between the list and the map does not change them.
  const queryKey = toSearchParams(readFilters(searchParams)).toString();
  const filters = useMemo(() => readFilters(new URLSearchParams(queryKey)), [queryKey]);
  const activeCount = activeFilterCount(filters);
  const sortId = useId();

  const [items, setItems] = useState([]); // a page of the list, or everything for the map
  const [loaded, setLoaded] = useState({}); // { view, queryKey } that `items` answers
  const [total, setTotal] = useState(0);
  const [request, setStatus] = useState('loading'); // loading | ready | error
  const status = request === 'ready' && loaded.view !== view ? 'loading' : request;
  const [loadingMore, setLoadingMore] = useState(false);
  const [locations, setLocations] = useState([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const requestId = useRef(0);
  const toolbar = useRef(null);

  useEffect(() => {
    fetchLocations()
      .then(setLocations)
      .catch(() => setLocations([]));
  }, []);

  // Opened straight on the map (a link, a refresh, back from a listing): all of it must be in view.
  useEffect(() => {
    if (view === 'map') toolbar.current?.scrollIntoView({ behavior: 'instant', block: 'start' });
    // Only on arrival; switchView() does it for the button.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // First page (or everything for the map) whenever the URL changes.
  useEffect(() => {
    const id = ++requestId.current;
    setStatus('loading');
    const load =
      view === 'map'
        ? fetchMapProperties(filters).then((rows) => ({ items: rows, total: rows.length }))
        : searchProperties(filters, { offset: 0, limit: PAGE_SIZE });
    load
      .then(({ items: rows, total: count }) => {
        if (id !== requestId.current) return;
        setItems(rows);
        setLoaded({ view, queryKey });
        setTotal(count);
        setStatus('ready');
      })
      .catch(() => id === requestId.current && setStatus('error'));
  }, [filters, queryKey, view, reloadKey]);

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

  const go = useCallback(
    (nextFilters, nextView) => {
      const params = toSearchParams(nextFilters);
      if (nextView === 'map') params.set('view', 'map');
      setSearchParams(params, { preventScrollReset: true });
    },
    [setSearchParams]
  );
  const update = useCallback((patch) => go({ ...filters, ...patch }, view), [go, filters, view]);
  const reset = () => go({ ...EMPTY_FILTERS, sort: filters.sort }, view);
  const switchView = (key) => {
    go(filters, key);
    // The map is as tall as the screen: bring all of it into view.
    if (key === 'map') toolbar.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  // The map stays on screen while new filters load, so it does not lose its place.
  const mapShown = view === 'map' && loaded.view === 'map' && items.length > 0 && status !== 'error';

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
          <div ref={toolbar} className="mb-7 flex scroll-mt-28 flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-soft" aria-live="polite">
              {status === 'ready' ? t('catalog.results', { count: total }) : t('common.loading')}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <div role="group" aria-label={t('map.view')} className="flex rounded-full border border-beige-dark bg-surface p-1">
                {VIEWS.map(([key, Icon]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={view === key}
                    onClick={() => view !== key && switchView(key)}
                    className={`flex min-h-9 items-center gap-2 rounded-full px-3.5 text-sm font-medium transition-colors duration-300 ${
                      view === key ? 'bg-ink text-on-ink' : 'text-ink-soft hover:text-ink'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {t(`map.views.${key}`)}
                  </button>
                ))}
              </div>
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
              {view === 'list' && (
                <>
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
                </>
              )}
            </div>
          </div>

          {mapShown ? (
            <MapView listings={items} busy={status === 'loading'} viewKey={loaded.queryKey} />
          ) : status === 'loading' ? (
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
