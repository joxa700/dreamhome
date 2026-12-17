import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Modal from '../ui/Modal';

export function PageHeader({ eyebrow, title, subtitle, action }) {
  return (
    <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="mt-3 text-3xl sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-3 max-w-2xl text-ink-soft">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0 self-start sm:self-auto">{action}</div>}
    </header>
  );
}

/** A number tile. With `to` the whole tile is a link and lifts on hover. */
export function StatCard({ label, value, icon: Icon, to, accent = false, loading = false }) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-ink-soft">{label}</p>
        {Icon && (
          <span
            className={`flex h-9 w-9 items-center justify-center rounded-full ${
              accent ? 'bg-gold text-white' : 'bg-ivory text-gold-dark'
            }`}
          >
            <Icon className="h-[1.05rem] w-[1.05rem]" />
          </span>
        )}
      </div>
      {loading ? (
        <span className="mt-4 block h-10 w-16 animate-pulse rounded bg-beige/70" aria-hidden />
      ) : (
        <p className="mt-4 font-serif text-4xl leading-none text-ink tabular-nums">{value}</p>
      )}
    </>
  );
  const cls = 'card-lux block p-6';
  return to ? (
    <Link to={to} className={`${cls} card-hover`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

const STATUS_STYLES = {
  pending: 'bg-[#f6efe0] text-[#7a5f2b]',
  approved: 'bg-[#e9f1ea] text-[#3f6b4a]',
  rejected: 'bg-[#fbecea] text-[#9a3f34]',
  hidden: 'bg-[#ecebe8] text-ink-soft',
};
const STATUS_DOTS = {
  pending: 'bg-gold',
  approved: 'bg-[#5c9a6b]',
  rejected: 'bg-[#c5594c]',
  hidden: 'bg-muted',
};

export function StatusBadge({ status, className = '' }) {
  const { t } = useTranslation();
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.68rem] font-medium tracking-[0.08em] whitespace-nowrap uppercase ${STATUS_STYLES[status]} ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOTS[status]}`} />
      {t(`listing.status.${status}`)}
    </span>
  );
}

export function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="card-lux flex flex-col items-center gap-4 px-6 py-14 text-center">
      {Icon && (
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-ivory text-gold-dark">
          <Icon className="h-6 w-6" />
        </span>
      )}
      <h2 className="text-2xl">{title}</h2>
      {text && <p className="max-w-md text-sm leading-relaxed text-ink-soft">{text}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ConfirmModal({ open, onClose, onConfirm, title, text, confirmLabel, danger = false, busy = false }) {
  const { t } = useTranslation();
  return (
    <Modal open={open} onClose={onClose} size="max-w-md" title={title} subtitle={text} dismissible={!busy}>
      <div className="grid gap-3 sm:grid-cols-2">
        <button type="button" onClick={onClose} disabled={busy} className="btn btn-outline">
          {t('common.cancel')}
        </button>
        <button type="button" onClick={onConfirm} disabled={busy} className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}>
          {busy && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />}
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function LoadError({ onRetry }) {
  const { t } = useTranslation();
  return (
    <div className="card-lux flex flex-col items-center gap-5 p-10 text-center">
      <p className="max-w-md text-sm text-ink-soft">{t('dashboard.loadError')}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn btn-outline">
          {t('catalog.retry')}
        </button>
      )}
    </div>
  );
}

/** Pill tabs with counts, same look as the admin users filter. */
export function FilterTabs({ tabs, value, onChange, label }) {
  return (
    <div role="tablist" aria-label={label} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
      {tabs.map(({ key, text, count }) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={value === key}
          onClick={() => onChange(key)}
          className={`flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm transition-colors ${
            value === key ? 'border-ink bg-ink text-white' : 'border-beige bg-white text-ink-soft hover:border-ink/40'
          }`}
        >
          {text}
          {count != null && <span className={`text-xs ${value === key ? 'text-white/60' : 'text-muted'}`}>{count}</span>}
        </button>
      ))}
    </div>
  );
}
