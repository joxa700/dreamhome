import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Page from '../../../components/Page';
import PropertyCard, { PropertyCardSkeleton } from '../../../components/property/PropertyCard';
import { EmptyState, LoadError, PageHeader, StatCard } from '../../../components/dashboard/DashboardUI';
import { ArrowRightIcon, CompareIcon, EyeIcon, HeartIcon } from '../../../components/ui/Icons';
import { useAuth } from '../../../context/AuthContext';
import { useFavorites } from '../../../context/FavoritesContext';
import { useToast } from '../../../components/ui/Toast';
import { compareList, recentList } from '../../../lib/localList';
import { fetchFavoriteProperties, fetchPropertiesByIds } from '../../../lib/properties';

function CardGrid({ items, loading, skeletons = 3 }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
      {loading
        ? Array.from({ length: skeletons }, (_, i) => <PropertyCardSkeleton key={i} />)
        : items.map((p) => <PropertyCard key={p.id} property={p} />)}
    </div>
  );
}

/** Loads favorite listings; cards un-hearted on this page disappear at once. */
function useFavoriteListings(limit) {
  const { user } = useAuth();
  const { ids } = useFavorites();
  const [state, setState] = useState({ loading: true, error: false, items: [] });

  const load = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: false }));
    fetchFavoriteProperties(user.id, { limit })
      .then((items) => setState({ loading: false, error: false, items }))
      .catch(() => setState({ loading: false, error: true, items: [] }));
  }, [user.id, limit]);

  useEffect(() => {
    load();
  }, [load]);

  return { ...state, items: state.items.filter((p) => ids.has(p.id)), reload: load };
}

export function BuyerOverview() {
  const { t } = useTranslation();
  const { profile, user } = useAuth();
  const favorites = useFavorites();
  const compared = compareList.use();
  const recent = recentList.use();
  const latest = useFavoriteListings(3);

  return (
    <Page className="space-y-10">
      <PageHeader
        eyebrow={t('roles.buyer')}
        title={t('dashboard.welcome', { name: profile?.full_name || user?.email })}
        subtitle={t('dashboard.buyer.subtitle')}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label={t('dashboard.buyer.stats.favorites')}
          value={favorites.count}
          loading={!favorites.loaded}
          icon={HeartIcon}
          to="/buyer/favorites"
          accent
        />
        <StatCard label={t('dashboard.buyer.stats.compared')} value={compared.length} icon={CompareIcon} to="/compare" />
        <StatCard label={t('dashboard.buyer.stats.viewed')} value={recent.length} icon={EyeIcon} to="/buyer/recent" />
      </div>

      <section className="space-y-6">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-2xl sm:text-3xl">{t('dashboard.buyer.latestFavorites')}</h2>
          {latest.items.length > 0 && (
            <Link to="/buyer/favorites" className="link-underline inline-flex items-center gap-1 text-sm text-ink-soft hover:text-ink">
              {t('home.featured.viewAll')}
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
          )}
        </div>
        {latest.error ? (
          <LoadError onRetry={latest.reload} />
        ) : !latest.loading && latest.items.length === 0 ? (
          <EmptyState
            icon={HeartIcon}
            title={t('favorites.empty.title')}
            text={t('favorites.empty.text')}
            action={
              <Link to="/properties" className="btn btn-primary">
                {t('favorites.empty.cta')}
              </Link>
            }
          />
        ) : (
          <CardGrid items={latest.items} loading={latest.loading} />
        )}
      </section>
    </Page>
  );
}

export function BuyerFavorites() {
  const { t } = useTranslation();
  const { items, loading, error, reload } = useFavoriteListings();

  return (
    <Page className="space-y-8">
      <PageHeader
        eyebrow={t('roles.buyer')}
        title={t('dashboard.buyer.nav.favorites')}
        subtitle={!loading && items.length > 0 ? t('common.listings', { count: items.length }) : t('favorites.subtitle')}
      />
      {error ? (
        <LoadError onRetry={reload} />
      ) : !loading && items.length === 0 ? (
        <EmptyState
          icon={HeartIcon}
          title={t('favorites.empty.title')}
          text={t('favorites.empty.text')}
          action={
            <Link to="/properties" className="btn btn-primary">
              {t('favorites.empty.cta')}
            </Link>
          }
        />
      ) : (
        <CardGrid items={items} loading={loading} skeletons={6} />
      )}
    </Page>
  );
}

export function BuyerRecent() {
  const { t } = useTranslation();
  const toast = useToast();
  const recent = recentList.use();
  const [state, setState] = useState({ loading: true, error: false, items: [] });
  const key = recent.map((r) => r.id).join(',');

  const load = useCallback(() => {
    const ids = key ? key.split(',') : [];
    if (!ids.length) {
      setState({ loading: false, error: false, items: [] });
      return;
    }
    setState((s) => ({ ...s, loading: s.items.length === 0, error: false }));
    fetchPropertiesByIds(ids)
      .then((items) => setState({ loading: false, error: false, items }))
      .catch(() => setState({ loading: false, error: true, items: [] }));
  }, [key]);

  useEffect(() => {
    load();
  }, [load]);

  const clearHistory = () => {
    recentList.clear();
    toast.show(t('recent.cleared'));
  };

  return (
    <Page className="space-y-8">
      <PageHeader
        eyebrow={t('roles.buyer')}
        title={t('dashboard.buyer.nav.recent')}
        subtitle={t('recent.subtitle', { max: recentList.max })}
        action={
          recent.length > 0 && (
            <button type="button" onClick={clearHistory} className="btn btn-outline">
              {t('recent.clear')}
            </button>
          )
        }
      />
      {state.error ? (
        <LoadError onRetry={load} />
      ) : !state.loading && state.items.length === 0 ? (
        <EmptyState
          icon={EyeIcon}
          title={t('recent.empty.title')}
          text={t('recent.empty.text')}
          action={
            <Link to="/properties" className="btn btn-primary">
              {t('favorites.empty.cta')}
            </Link>
          }
        />
      ) : (
        <CardGrid items={state.items} loading={state.loading} skeletons={Math.min(recent.length, 6)} />
      )}
    </Page>
  );
}
