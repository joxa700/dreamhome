import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import Page from '../../../components/Page';
import Modal from '../../../components/ui/Modal';
import Spinner from '../../../components/ui/Spinner';
import { Alert } from '../../../components/ui/FormControls';
import { PlusIcon } from '../../../components/ui/Icons';
import { Avatar } from '../../../components/layout/UserMenu';
import { staffAction, staffErrorKey } from '../../../lib/staffApi';
import AddStaffModal from './AddStaffModal';

const FILTERS = ['all', 'buyer', 'seller', 'admin'];
const DATE_LOCALES = { uz: 'uz-Latn-UZ', ru: 'ru-RU', en: 'en-GB' };

const ROLE_BADGE = {
  admin: 'bg-ink text-white',
  seller: 'bg-[#f3ead8] text-gold-dark',
  buyer: 'bg-ivory text-ink-soft',
};

function RoleBadge({ role }) {
  const { t } = useTranslation();
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-1 text-[0.65rem] font-medium tracking-[0.15em] uppercase ${ROLE_BADGE[role] ?? ROLE_BADGE.buyer}`}
    >
      {t(`roles.${role}`)}
    </span>
  );
}

function StatusBadge({ active }) {
  const { t } = useTranslation();
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs ${active ? 'text-[#3f6b4a]' : 'text-[#a2473c]'}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-[#5c9a6b]' : 'bg-[#c5594c]'}`} />
      {active ? t('admin.users.status.active') : t('admin.users.status.inactive')}
    </span>
  );
}

function RowActions({ user, busy, onAsk }) {
  const { t } = useTranslation();
  if (user.role !== 'seller') return <span className="text-muted">—</span>;
  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        disabled={busy}
        onClick={() => onAsk(user.is_active ? 'deactivate' : 'activate', user)}
        className="btn btn-outline px-3 py-1.5 text-xs"
      >
        {user.is_active ? t('admin.users.actions.deactivate') : t('admin.users.actions.activate')}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => onAsk('delete', user)}
        className="btn px-3 py-1.5 text-xs text-[#a2473c] hover:bg-[#fbf1ef]"
      >
        {t('admin.users.actions.delete')}
      </button>
    </div>
  );
}

export default function AdminUsers() {
  const { t, i18n } = useTranslation();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [confirm, setConfirm] = useState(null); // { action, user } — kept during close animation
  const [confirmOpen, setConfirmOpen] = useState(false);
  const ask = (action, user) => {
    setConfirm({ action, user });
    setConfirmOpen(true);
  };
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoadError('');
    try {
      const data = await staffAction('list');
      setUsers(data?.users ?? []);
    } catch (err) {
      setLoadError(t(staffErrorKey(err)));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(''), 3500);
    return () => clearTimeout(id);
  }, [notice]);

  const counts = useMemo(() => {
    const c = { all: users.length, buyer: 0, seller: 0, admin: 0 };
    users.forEach((u) => (c[u.role] = (c[u.role] ?? 0) + 1));
    return c;
  }, [users]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter(
      (u) =>
        (filter === 'all' || u.role === filter) &&
        (!q || [u.full_name, u.email, u.phone].some((v) => v?.toLowerCase().includes(q)))
    );
  }, [users, filter, query]);

  const dateFmt = useMemo(
    () => new Intl.DateTimeFormat(DATE_LOCALES[i18n.resolvedLanguage] ?? 'en-GB', { dateStyle: 'medium' }),
    [i18n.resolvedLanguage]
  );

  const runAction = async () => {
    const { action, user } = confirm;
    setConfirmOpen(false);
    setActionError('');
    setBusyId(user.id);
    try {
      await staffAction(action, { user_id: user.id });
      setUsers((list) =>
        action === 'delete'
          ? list.filter((u) => u.id !== user.id)
          : list.map((u) => (u.id === user.id ? { ...u, is_active: action === 'activate' } : u))
      );
      setNotice(t(`admin.users.done.${action}`));
    } catch (err) {
      setActionError(t(staffErrorKey(err)));
    } finally {
      setBusyId(null);
    }
  };

  const displayName = (u) => u.full_name || u.email || '—';

  return (
    <Page className="space-y-7">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">{t('roles.admin')}</p>
          <h1 className="mt-3 text-3xl sm:text-4xl">{t('admin.users.title')}</h1>
          <p className="mt-3 text-ink-soft">{t('admin.users.subtitle')}</p>
        </div>
        <button type="button" onClick={() => setAddOpen(true)} className="btn btn-gold self-start sm:self-auto">
          <PlusIcon className="h-4 w-4" />
          {t('admin.users.addStaff')}
        </button>
      </header>

      {/* Filters + search */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              aria-pressed={filter === f}
              className={`flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm transition-colors ${
                filter === f ? 'border-ink bg-ink text-white' : 'border-beige bg-white text-ink-soft hover:border-ink/40'
              }`}
            >
              {t(`admin.users.filters.${f}`)}
              <span className={`text-xs ${filter === f ? 'text-white/60' : 'text-muted'}`}>{counts[f] ?? 0}</span>
            </button>
          ))}
        </div>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('admin.users.search')}
          aria-label={t('admin.users.search')}
          className="input-lux lg:max-w-xs"
        />
      </div>

      <Alert>{actionError}</Alert>
      <Alert type="success">{notice}</Alert>

      {loading ? (
        <div className="card-lux flex min-h-64 items-center justify-center">
          <Spinner />
        </div>
      ) : loadError ? (
        <div className="card-lux flex flex-col items-center gap-5 p-10 text-center">
          <p className="max-w-md text-sm text-ink-soft">{loadError}</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              load();
            }}
            className="btn btn-outline"
          >
            {t('admin.users.retry')}
          </button>
        </div>
      ) : visible.length === 0 ? (
        <div className="card-lux p-12 text-center text-sm text-ink-soft">{t('admin.users.empty')}</div>
      ) : (
        <>
          {/* Table (laptop) */}
          <div className="card-lux hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-beige text-xs tracking-wide text-muted uppercase">
                  <th className="px-5 py-4 font-medium">{t('admin.users.columns.user')}</th>
                  <th className="px-5 py-4 font-medium">{t('admin.users.columns.email')}</th>
                  <th className="px-5 py-4 font-medium">{t('admin.users.columns.phone')}</th>
                  <th className="px-5 py-4 font-medium">{t('admin.users.columns.role')}</th>
                  <th className="px-5 py-4 font-medium">{t('admin.users.columns.status')}</th>
                  <th className="px-5 py-4 font-medium">{t('admin.users.columns.created')}</th>
                  <th className="px-5 py-4 font-medium">{t('admin.users.columns.actions')}</th>
                </tr>
              </thead>
              <tbody>
                <AnimatePresence initial={false}>
                  {visible.map((u) => (
                    <motion.tr
                      key={u.id}
                      layout
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="border-b border-beige/70 transition-colors last:border-0 hover:bg-ivory/60"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <Avatar profile={u} user={u} />
                          <p className="max-w-[12rem] truncate font-medium">{displayName(u)}</p>
                        </div>
                      </td>
                      <td className="max-w-[14rem] truncate px-5 py-4 text-ink-soft">{u.email || '—'}</td>
                      <td className="px-5 py-4 whitespace-nowrap text-ink-soft">{u.phone || '—'}</td>
                      <td className="px-5 py-4">
                        <RoleBadge role={u.role} />
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <StatusBadge active={u.is_active} />
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-ink-soft">
                        {dateFmt.format(new Date(u.created_at))}
                      </td>
                      <td className="px-5 py-4">
                        <RowActions user={u} busy={busyId === u.id} onAsk={ask} />
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
          </div>

          {/* Cards (phone) */}
          <ul className="space-y-3 md:hidden">
            {visible.map((u) => (
              <li key={u.id} className="card-lux space-y-4 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar profile={u} user={u} size="h-11 w-11" />
                    <div className="min-w-0">
                      <p className="truncate font-medium">{displayName(u)}</p>
                      <p className="truncate text-xs text-muted">{u.email}</p>
                    </div>
                  </div>
                  <RoleBadge role={u.role} />
                </div>
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-muted">{t('admin.users.columns.phone')}</dt>
                    <dd className="mt-0.5">{u.phone || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">{t('admin.users.columns.created')}</dt>
                    <dd className="mt-0.5">{dateFmt.format(new Date(u.created_at))}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">{t('admin.users.columns.status')}</dt>
                    <dd className="mt-0.5">
                      <StatusBadge active={u.is_active} />
                    </dd>
                  </div>
                </dl>
                {u.role === 'seller' && (
                  <RowActions user={u} busy={busyId === u.id} onAsk={ask} />
                )}
              </li>
            ))}
          </ul>

          <p className="text-xs text-muted">{t('admin.users.total', { count: visible.length })}</p>
        </>
      )}

      <AddStaffModal open={addOpen} onClose={() => setAddOpen(false)} onCreated={load} />

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        size="max-w-md"
        title={confirm ? t(`admin.users.confirm.${confirm.action}Title`) : ''}
        subtitle={confirm ? t(`admin.users.confirm.${confirm.action}Text`, { name: displayName(confirm.user) }) : ''}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <button type="button" onClick={() => setConfirmOpen(false)} className="btn btn-outline">
            {t('admin.users.confirm.cancel')}
          </button>
          <button
            type="button"
            onClick={runAction}
            className={`btn ${confirm?.action === 'delete' ? 'bg-[#a2473c] text-white hover:bg-[#8a3a30]' : 'btn-primary'}`}
          >
            {confirm ? t(`admin.users.actions.${confirm.action}`) : ''}
          </button>
        </div>
      </Modal>
    </Page>
  );
}
