import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Page from '../../components/Page';
import { EmptyState, LoadError, PageHeader } from '../../components/dashboard/DashboardUI';
import { CalendarIcon, PhoneIcon } from '../../components/ui/Icons';
import Spinner from '../../components/ui/Spinner';
import { useAuth } from '../../context/AuthContext';
import { formatUzPhone } from '../../lib/leads';
import { fetchViewings } from '../../lib/viewings';
import { formatDate, formatDateTime, placeLabel } from '../../utils/format';

const STATUS_STYLES = {
  new: 'bg-[#f6efe0] text-[#7a5f2b]',
  confirmed: 'bg-[#e9f1ea] text-[#3f6b4a]',
  cancelled: 'bg-[#ecebe8] text-ink-soft',
};

/**
 * Buyer: "Mening uchrashuvlarim". Seller / admin: "Ko'rishga so'rovlar".
 * RLS returns buyer's own + seller's listings + (admin) all, so the seller
 * view keeps only requests for their own listings.
 */
export default function ViewingsPage({ role }) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const [items, setItems] = useState(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const forBuyer = role === 'buyer';

  useEffect(() => {
    let alive = true;
    setItems(null);
    setError(false);
    fetchViewings()
      .then((rows) => alive && setItems(rows))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [attempt]);

  const visible = useMemo(() => {
    if (!items) return [];
    if (role === 'buyer') return items.filter((v) => v.buyer_id === user.id);
    if (role === 'seller') return items.filter((v) => v.property?.seller_id === user.id);
    return items;
  }, [items, role, user.id]);

  const today = new Date().toISOString().slice(0, 10);
  const lng = i18n.resolvedLanguage;

  return (
    <Page className="space-y-7">
      <PageHeader
        eyebrow={t(`roles.${role}`)}
        title={t(forBuyer ? 'viewings.dashboard.buyerTitle' : 'viewings.dashboard.staffTitle')}
        subtitle={t(forBuyer ? 'viewings.dashboard.buyerSubtitle' : 'viewings.dashboard.staffSubtitle')}
      />

      {error ? (
        <LoadError onRetry={() => setAttempt((n) => n + 1)} />
      ) : !items ? (
        <Spinner />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={CalendarIcon}
          title={t('viewings.dashboard.emptyTitle')}
          text={t(forBuyer ? 'viewings.dashboard.emptyBuyer' : 'viewings.dashboard.emptyStaff')}
          action={
            forBuyer && (
              <Link to="/properties" className="btn btn-primary">
                {t('viewings.dashboard.browse')}
              </Link>
            )
          }
        />
      ) : (
        <ul className="space-y-4">
          {visible.map((v) => {
            const upcoming = v.date >= today;
            const p = v.property;
            return (
              <li key={v.id} className={`card-lux p-4 sm:p-6 ${upcoming && v.status === 'new' ? 'border-l-[3px] border-l-gold' : ''}`}>
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-serif text-xl tabular-nums sm:text-2xl">
                        {formatDate(`${v.date}T00:00:00`, lng)}, {v.time_slot}
                      </span>
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ${STATUS_STYLES[v.status] ?? STATUS_STYLES.new}`}
                      >
                        {t(`viewings.status.${v.status}`)}
                      </span>
                    </div>
                    {p ? (
                      <Link to={`/properties/${p.id}`} className="link-underline mt-2 inline-block text-sm font-medium text-ink">
                        {p.title}
                      </Link>
                    ) : (
                      <p className="mt-2 text-sm text-muted">{t('leads.dashboard.propertyRemoved')}</p>
                    )}
                    {p && <p className="text-xs text-muted">{placeLabel(p)}</p>}
                    {!forBuyer && (
                      <p className="mt-3 text-sm text-ink">
                        {v.name} ·{' '}
                        <a href={`tel:${v.phone}`} className="link-underline text-gold-dark tabular-nums hover:text-ink">
                          {formatUzPhone(v.phone)}
                        </a>
                      </p>
                    )}
                    {v.comment && <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-ink-soft">{v.comment}</p>}
                    <p className="mt-3 text-xs text-muted">{formatDateTime(v.created_at, lng)}</p>
                  </div>
                  {!forBuyer && (
                    <a href={`tel:${v.phone}`} className="btn btn-primary shrink-0 self-start px-5 py-2.5 text-xs sm:self-center">
                      <PhoneIcon className="h-4 w-4" />
                      {t('leads.dashboard.call')}
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Page>
  );
}
