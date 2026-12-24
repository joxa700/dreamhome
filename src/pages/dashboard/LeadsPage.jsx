import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import Page from '../../components/Page';
import ImageWithFallback from '../../components/ui/ImageWithFallback';
import { EmptyState, FilterTabs, LoadError, PageHeader } from '../../components/dashboard/DashboardUI';
import { ArrowRightIcon, KeyIcon, MessageIcon, PhoneIcon, SearchIcon } from '../../components/ui/Icons';
import { useToast } from '../../components/ui/Toast';
import EstimateDetails from '../../components/estimate/EstimateDetails';
import { fetchLeads, formatUzPhone, LEAD_STATUSES, LEAD_TYPES, notifyLeadsChange, updateLeadStatus } from '../../lib/leads';
import { sized } from '../../lib/images';
import { formatDateTime, formatPrice } from '../../utils/format';

const STATUS_TABS = ['all', ...LEAD_STATUSES];
const TYPE_TABS = ['all', ...LEAD_TYPES];
const LONG_MESSAGE = 220;

const STATUS_STYLES = {
  new: 'bg-[#f6efe0] text-[#7a5f2b]',
  contacted: 'bg-[#e9f1ea] text-[#3f6b4a]',
  closed: 'bg-[#ecebe8] text-ink-soft',
};
const STATUS_DOTS = { new: 'bg-gold', contacted: 'bg-[#5c9a6b]', closed: 'bg-muted' };

export function LeadStatusBadge({ status }) {
  const { t } = useTranslation();
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ${STATUS_STYLES[status]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOTS[status]}`} />
      {t(`leads.status.${status}`)}
    </span>
  );
}

export function StatusSwitch({ value, onChange, busy }) {
  const { t } = useTranslation();
  return (
    <div role="radiogroup" aria-label={t('leads.dashboard.statusLabel')} className="inline-flex rounded-full border border-beige bg-ivory p-1">
      {LEAD_STATUSES.map((s) => (
        <button
          key={s}
          type="button"
          role="radio"
          aria-checked={value === s}
          disabled={busy}
          onClick={() => value !== s && onChange(s)}
          className={`min-h-9 rounded-full px-3.5 text-xs font-medium transition-colors duration-300 ${
            value === s ? 'bg-ink text-on-ink' : 'text-ink-soft hover:text-ink'
          }`}
        >
          {t(`leads.status.${s}`)}
        </button>
      ))}
    </div>
  );
}

function LeadCard({ lead, busy, onStatus, showType }) {
  const { t, i18n } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const p = lead.property;
  const isPublic = p && p.status === 'approved' && !p.is_hidden;
  const title = p?.title ?? lead.property_title;
  const long = (lead.message?.length ?? 0) > LONG_MESSAGE;

  return (
    <motion.li
      layout
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className={`card-lux overflow-hidden ${lead.status === 'new' ? 'border-l-[3px] border-l-gold' : ''}`}
    >
      <div className="flex flex-col gap-5 p-4 sm:p-6 lg:flex-row">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <LeadStatusBadge status={lead.status} />
            {showType && (
              <span className="rounded-full border border-beige px-2.5 py-1 text-xs font-medium text-ink-soft">
                {t(`leads.types.${lead.type}`)}
              </span>
            )}
            <span className="text-xs text-muted">{formatDateTime(lead.created_at, i18n.resolvedLanguage)}</span>
          </div>

          <div className="mt-4 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-4">
            <p className="text-lg font-medium text-ink">{lead.name}</p>
            <a href={`tel:${lead.phone}`} className="link-underline self-start text-sm text-gold-dark tabular-nums hover:text-ink">
              {formatUzPhone(lead.phone)}
            </a>
          </div>

          {lead.message && (
            <div className="mt-3">
              <p className={`text-sm leading-relaxed whitespace-pre-line text-ink-soft ${long && !expanded ? 'line-clamp-3' : ''}`}>
                {lead.message}
              </p>
              {long && (
                <button type="button" onClick={() => setExpanded((v) => !v)} className="mt-1 text-xs font-medium text-gold-dark hover:text-ink">
                  {expanded ? t('leads.dashboard.less') : t('leads.dashboard.more')}
                </button>
              )}
            </div>
          )}

          {lead.estimate && <EstimateDetails lead={lead} />}

          {title && (
            <div className="mt-4 flex items-center gap-3 rounded-2xl bg-ivory p-2.5 pr-4">
              <ImageWithFallback src={sized(lead.image, 200)} alt="" showLabel={false} className="h-11 w-14 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{title}</p>
                <p className="truncate text-xs text-muted">
                  {p ? formatPrice(p.price, p.listing_type, t) : t('leads.dashboard.propertyRemoved')}
                </p>
              </div>
              {isPublic && (
                <Link
                  to={`/properties/${p.id}`}
                  aria-label={t('leads.dashboard.openProperty')}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-surface hover:text-ink"
                >
                  <ArrowRightIcon className="h-4 w-4" />
                </Link>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3 border-t border-beige pt-4 sm:flex-row sm:items-center sm:justify-between lg:w-60 lg:flex-col lg:items-stretch lg:justify-start lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
          <a href={`tel:${lead.phone}`} className="btn btn-primary px-5 py-2.5 text-xs">
            <PhoneIcon className="h-4 w-4" />
            {t('leads.dashboard.call')}
          </a>
          <StatusSwitch value={lead.status} busy={busy} onChange={(s) => onStatus(lead, s)} />
        </div>
      </div>
    </motion.li>
  );
}

/** Zayavkalar: a seller sees leads of their own listings (RLS), an admin sees all. */
export default function LeadsPage({ role }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const status = STATUS_TABS.includes(params.get('status')) ? params.get('status') : 'all';
  const type = TYPE_TABS.includes(params.get('type')) ? params.get('type') : 'all';
  const isAdmin = role === 'admin';

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(false);
    fetchLeads()
      .then(setItems)
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value === 'all') next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const byType = useMemo(() => items.filter((l) => type === 'all' || l.type === type), [items, type]);

  const counts = useMemo(() => {
    const c = { all: byType.length, new: 0, contacted: 0, closed: 0 };
    byType.forEach((l) => (c[l.status] += 1));
    return c;
  }, [byType]);

  const typeCounts = useMemo(() => {
    const c = { all: items.length, ...Object.fromEntries(LEAD_TYPES.map((k) => [k, 0])) };
    items.forEach((l) => (c[l.type] += 1));
    return c;
  }, [items]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, '');
    return byType.filter(
      (l) =>
        (status === 'all' || l.status === status) &&
        (!q ||
          [l.name, l.message, l.property_title, l.property?.title].some((v) => v?.toLowerCase().includes(q)) ||
          (qDigits.length >= 3 && l.phone.includes(qDigits)))
    );
  }, [byType, status, query]);

  const changeStatus = async (lead, next) => {
    const prev = lead.status;
    setBusyId(lead.id);
    setItems((list) => list.map((l) => (l.id === lead.id ? { ...l, status: next } : l)));
    try {
      await updateLeadStatus(lead.id, next);
      notifyLeadsChange();
      toast.show(t('leads.toast.status', { status: t(`leads.status.${next}`) }));
    } catch {
      setItems((list) => list.map((l) => (l.id === lead.id ? { ...l, status: prev } : l)));
      toast.show(t('leads.toast.error'));
    } finally {
      setBusyId(null);
    }
  };

  const filtered = status !== 'all' || type !== 'all' || query.trim();

  return (
    <Page className="space-y-7">
      <PageHeader
        eyebrow={t(`roles.${role}`)}
        title={t('leads.dashboard.title')}
        subtitle={t(`leads.dashboard.subtitle.${role}`)}
      />

      {isAdmin && (
        <FilterTabs
          label={t('leads.dashboard.typeLabel')}
          value={type}
          onChange={(key) => setParam('type', key)}
          tabs={TYPE_TABS.map((key) => ({
            key,
            text: key === 'all' ? t('leads.dashboard.allTypes') : t(`leads.types.${key}`),
            count: loading ? null : typeCounts[key],
          }))}
        />
      )}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <FilterTabs
          label={t('leads.dashboard.statusLabel')}
          value={status}
          onChange={(key) => setParam('status', key)}
          tabs={STATUS_TABS.map((key) => ({
            key,
            text: key === 'all' ? t('leads.dashboard.all') : t(`leads.status.${key}`),
            count: loading ? null : counts[key],
          }))}
        />
        <label className="relative block lg:w-80">
          <span className="sr-only">{t('leads.dashboard.search')}</span>
          <SearchIcon className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('leads.dashboard.search')}
            className="input-lux pl-11"
          />
        </label>
      </div>

      {error ? (
        <LoadError onRetry={load} />
      ) : loading ? (
        <div className="space-y-3" aria-hidden>
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="card-lux h-40 animate-pulse" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={isAdmin ? MessageIcon : KeyIcon}
          title={filtered ? t('leads.dashboard.emptyFiltered') : t('leads.dashboard.empty.title')}
          text={filtered ? null : t(`leads.dashboard.empty.text.${role}`)}
        />
      ) : (
        <ul className="space-y-3">
          <AnimatePresence initial={false}>
            {visible.map((lead) => (
              <LeadCard key={lead.id} lead={lead} busy={busyId === lead.id} onStatus={changeStatus} showType={isAdmin} />
            ))}
          </AnimatePresence>
        </ul>
      )}
    </Page>
  );
}
