import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Page from '../components/Page';
import BundleCard from '../components/interior/BundleCard';
import CartDock from '../components/interior/CartDock';
import ProductView from '../components/interior/ProductView';
import Reviews from '../components/reviews/Reviews';
import { EmptyState, LoadError } from '../components/dashboard/DashboardUI';
import { ChevronLeftIcon, CubeIcon, RulerIcon, SofaIcon } from '../components/ui/Icons';
import Spinner from '../components/ui/Spinner';
import { useAddBundle } from '../hooks/useAddBundle';
import { useAddToCart } from '../hooks/useAddToCart';
import { useBundles } from '../hooks/useBundles';
import { useRatings } from '../hooks/useRatings';
import { fetchProduct, localized } from '../lib/furniture';

/** /interior/products/:id — one piece of furniture on its own page. */
export default function FurnitureProduct() {
  const { t, i18n } = useTranslation();
  const { id } = useParams();
  const addToCart = useAddToCart();
  const addBundle = useAddBundle();
  const bundles = useBundles().filter((b) => b.items.some((i) => i.product_id === id));
  const { ratings, reload } = useRatings();
  const [state, setState] = useState({ id: null, product: null, error: false });
  const [attempt, setAttempt] = useState(0);
  const [variant, setVariant] = useState(null);

  useEffect(() => {
    let alive = true;
    setState({ id: null, product: null, error: false });
    setVariant(null);
    fetchProduct(id)
      .then((product) => alive && setState({ id, product, error: false }))
      .catch(() => alive && setState({ id, product: null, error: true }));
    return () => {
      alive = false;
    };
  }, [id, attempt]);

  const { product, error } = state;
  const name = product ? localized(product, 'name', i18n.resolvedLanguage) : '';
  useEffect(() => {
    if (!name) return undefined;
    const prev = document.title;
    document.title = `${name} — ${t('interior.brand')}`;
    return () => {
      document.title = prev;
    };
  }, [name, t]);

  if (state.id !== id) return <Spinner fullPage />;

  const back = (
    <Link to="/interior" className="inline-flex min-h-10 items-center gap-1.5 text-sm text-ink-soft transition-colors hover:text-ink">
      <ChevronLeftIcon className="h-4 w-4" />
      {t('interior.catalog.title')}
    </Link>
  );

  return (
    <Page className="container-lux space-y-8 py-6 sm:py-10">
      {error || !product ? (
        <>
          {back}
          {error ? (
            <LoadError onRetry={() => setAttempt((n) => n + 1)} />
          ) : (
            <EmptyState icon={SofaIcon} title={t('interior.product.notFound')} text={t('interior.product.notFoundText')} />
          )}
        </>
      ) : (
        <>
          <header>
            {back}
            <div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h1 className="text-3xl sm:text-4xl">{name}</h1>
                <p className="mt-2 text-sm text-muted">
                  {[product.category && t(`interior.categories.${product.category}`), t(`interior.zones.${product.zone}`)].filter(Boolean).join(' · ')}
                </p>
              </div>
              {product.is_active && product.model_url && (
                <div className="flex shrink-0 flex-wrap gap-3">
                  <Link to={`/interior/planner?add=${product.id}`} className="btn btn-outline">
                    <RulerIcon className="h-4 w-4" />
                    {t('planner.tryIt')}
                  </Link>
                  <Link to={`/interior/showroom?product=${product.id}`} className="btn btn-outline">
                    <CubeIcon className="h-4 w-4" />
                    {t('interior.product.inShowroom')}
                  </Link>
                </div>
              )}
            </div>
          </header>
          <div className="card-lux p-4 sm:p-7">
            <ProductView product={product} variant={variant} onVariant={setVariant} onAdd={addToCart} rating={ratings?.get(product.id)} reviewsTo={ratings ? '#reviews' : null} />
          </div>
          {bundles.length > 0 && (
            <section>
              <h2 className="text-2xl sm:text-3xl">{t('bundles.cheaper')}</h2>
              <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {bundles.map((b) => (
                  <BundleCard key={b.id} bundle={b} onAdd={addBundle} />
                ))}
              </div>
            </section>
          )}
          <Reviews productId={product.id} rating={ratings?.get(product.id)} onChanged={reload} />
        </>
      )}
      <CartDock />
    </Page>
  );
}
