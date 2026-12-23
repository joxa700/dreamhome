import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Page from '../../components/Page';
import { EmptyState, LoadError, PageHeader } from '../../components/dashboard/DashboardUI';
import { OrderItems, OrderNumber, OrderProgress, OrderStatusBadge } from '../../components/orders/OrderParts';
import { BagIcon, PinIcon } from '../../components/ui/Icons';
import Spinner from '../../components/ui/Spinner';
import { useAuth } from '../../context/AuthContext';
import { fetchMyOrders } from '../../lib/orders';
import { formatDateTime } from '../../utils/format';

/** "Mening buyurtmalarim": the user's own furniture orders with their progress. */
export default function MyOrders({ role }) {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage;
  const { user } = useAuth();
  const [state, setState] = useState({ loading: true, error: false, items: [] });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: false }));
    fetchMyOrders(user.id)
      .then((items) => alive && setState({ loading: false, error: false, items }))
      .catch(() => alive && setState({ loading: false, error: true, items: [] }));
    return () => {
      alive = false;
    };
  }, [user.id, attempt]);

  const { loading, error, items } = state;
  return (
    <Page className="space-y-7">
      <PageHeader eyebrow={t(`roles.${role}`)} title={t('orders.mine.title')} subtitle={t('orders.mine.subtitle')} />

      {error ? (
        <LoadError onRetry={() => setAttempt((n) => n + 1)} />
      ) : loading ? (
        <Spinner />
      ) : !items?.length ? (
        // null: the database has no migration 012 yet
        <EmptyState
          icon={BagIcon}
          title={t(items ? 'orders.mine.empty.title' : 'orders.mine.notReady.title')}
          text={t(items ? 'orders.mine.empty.text' : 'orders.mine.notReady.text')}
          action={
            <Link to="/interior/catalog" className="btn btn-primary">
              {t('orders.mine.browse')}
            </Link>
          }
        />
      ) : (
        <ul className="space-y-4">
          {items.map((o) => (
            <li key={o.id} className="card-lux p-4 sm:p-6">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <OrderStatusBadge status={o.order_status} />
                <OrderNumber id={o.id} />
                <span className="text-xs text-muted">{formatDateTime(o.created_at, lng)}</span>
              </div>
              <div className="my-6">
                {o.order_status === 'cancelled' ? (
                  <p className="text-sm leading-relaxed text-ink-soft">{t('orders.mine.cancelled')}</p>
                ) : (
                  <OrderProgress status={o.order_status} />
                )}
              </div>
              <OrderItems order={o} />
              {o.address && (
                <p className="mt-4 flex items-start gap-2 text-sm leading-relaxed text-ink-soft">
                  <PinIcon className="mt-0.5 h-4 w-4 shrink-0 text-gold-dark" />
                  <span>
                    <span className="sr-only">{t('admin.orders.address')}: </span>
                    {o.address}
                  </span>
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
