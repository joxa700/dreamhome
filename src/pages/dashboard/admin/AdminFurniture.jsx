import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import Page from '../../../components/Page';
import ImageWithFallback from '../../../components/ui/ImageWithFallback';
import { Toggle } from '../../../components/ui/FormControls';
import { ConfirmModal, EmptyState, FilterTabs, LoadError, PageHeader } from '../../../components/dashboard/DashboardUI';
import { PencilIcon, PlusIcon, SearchIcon, SofaIcon, TrashIcon } from '../../../components/ui/Icons';
import { useToast } from '../../../components/ui/Toast';
import {
  deleteFurniture,
  fetchFurnitureAdmin,
  furnitureErrorKey,
  localized,
  setFurnitureActive,
  SLOTS,
  ZONES,
} from '../../../lib/furniture';
import { formatUzs } from '../../../utils/format';

const TABS = ['all', ...ZONES];

function Swatches({ variants }) {
  if (!variants?.length) return null;
  return (
    <span className="flex -space-x-1">
      {variants.slice(0, 4).map((v) => (
        <span key={v.hex + v.name_uz} className="h-3.5 w-3.5 rounded-full border border-white ring-1 ring-beige" style={{ background: v.hex }} />
      ))}
    </span>
  );
}

function RowActions({ p, busy, onDelete }) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-1">
      <Link
        to={`/admin/furniture/${p.id}/edit`}
        aria-label={t('admin.furniture.actions.edit')}
        title={t('admin.furniture.actions.edit')}
        className="flex h-10 w-10 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-ivory hover:text-ink"
      >
        <PencilIcon className="h-[1.1rem] w-[1.1rem]" />
      </Link>
      <button
        type="button"
        disabled={busy}
        onClick={() => onDelete(p)}
        aria-label={t('admin.furniture.actions.delete')}
        title={t('admin.furniture.actions.delete')}
        className="flex h-10 w-10 items-center justify-center rounded-full text-[#a2473c] transition-colors hover:bg-[#fbf1ef]"
      >
        <TrashIcon className="h-[1.1rem] w-[1.1rem]" />
      </button>
    </div>
  );
}

/** Which slots of each zone hold an active product. */
function SlotMap({ items }) {
  const { t, i18n } = useTranslation();
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {ZONES.map((zone) => (
        <div key={zone} className="card-lux p-4">
          <p className="text-sm font-medium">{t(`interior.zones.${zone}`)}</p>
          <div className="mt-3 grid grid-cols-4 gap-1.5">
            {SLOTS.map((slot) => {
              const p = items.find((x) => x.zone === zone && x.slot === slot && x.is_active);
              return (
                <span
                  key={slot}
                  title={p ? localized(p, 'name', i18n.resolvedLanguage) : t('admin.furniture.slotFree')}
                  className={`flex h-8 items-center justify-center rounded-lg text-xs tabular-nums ${
                    p ? 'bg-ink text-on-ink' : 'border border-dashed border-beige-dark text-muted'
                  }`}
                >
                  {slot}
                </span>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function AdminFurniture() {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage;
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const zone = TABS.includes(params.get('zone')) ? params.get('zone') : 'all';
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(false);
    fetchFurnitureAdmin()
      .then(setItems)
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const c = Object.fromEntries(TABS.map((k) => [k, 0]));
    items.forEach((p) => {
      c.all += 1;
      c[p.zone] += 1;
    });
    return c;
  }, [items]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter(
      (p) =>
        (zone === 'all' || p.zone === zone) &&
        (!q || [p.name_uz, p.name_ru, p.name_en].some((v) => v?.toLowerCase().includes(q)))
    );
  }, [items, zone, query]);

  const toggleActive = async (p, next) => {
    setBusyId(p.id);
    setItems((list) => list.map((x) => (x.id === p.id ? { ...x, is_active: next } : x)));
    try {
      const row = await setFurnitureActive(p.id, next);
      setItems((list) => list.map((x) => (x.id === p.id ? row : x)));
      toast.show(t(next ? 'admin.furniture.toast.activated' : 'admin.furniture.toast.deactivated'));
    } catch (err) {
      setItems((list) => list.map((x) => (x.id === p.id ? { ...x, is_active: !next } : x)));
      toast.show(t(furnitureErrorKey(err)));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async () => {
    const p = deleting;
    setBusyId(p.id);
    try {
      await deleteFurniture(p);
      setItems((list) => list.filter((x) => x.id !== p.id));
      toast.show(t('admin.furniture.toast.deleted'));
      setDeleting(null);
    } catch (err) {
      if (err?.code === 'files') {
        // The row is gone; only the bucket cleanup failed.
        setItems((list) => list.filter((x) => x.id !== p.id));
        setDeleting(null);
        toast.show(t('admin.furniture.errors.files'));
      } else {
        toast.show(t(furnitureErrorKey(err)));
      }
    } finally {
      setBusyId(null);
    }
  };

  const name = (p) => localized(p, 'name', lng);

  return (
    <Page className="space-y-7">
      <PageHeader
        eyebrow={t('interior.brand')}
        title={t('admin.furniture.title')}
        subtitle={t('admin.furniture.subtitle')}
        action={
          <Link to="/admin/furniture/new" className="btn btn-primary">
            <PlusIcon className="h-4 w-4" />
            {t('admin.furniture.add')}
          </Link>
        }
      />

      {!loading && !error && <SlotMap items={items} />}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <FilterTabs
          label={t('admin.furniture.zoneLabel')}
          value={zone}
          onChange={(key) => setParams(key === 'all' ? {} : { zone: key }, { replace: true })}
          tabs={TABS.map((key) => ({
            key,
            text: key === 'all' ? t('admin.furniture.allZones') : t(`interior.zones.${key}`),
            count: loading ? null : counts[key],
          }))}
        />
        <label className="relative block lg:w-72">
          <span className="sr-only">{t('admin.furniture.search')}</span>
          <SearchIcon className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('admin.furniture.search')}
            className="input-lux pl-11"
          />
        </label>
      </div>

      {error ? (
        <LoadError onRetry={load} />
      ) : loading ? (
        <div className="space-y-3" aria-hidden>
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="card-lux h-20 animate-pulse" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={SofaIcon}
          title={query || zone !== 'all' ? t('admin.furniture.emptyFiltered') : t('admin.furniture.empty.title')}
          text={query || zone !== 'all' ? null : t('admin.furniture.empty.text')}
          action={
            !query && zone === 'all' ? (
              <Link to="/admin/furniture/new" className="btn btn-primary">
                <PlusIcon className="h-4 w-4" />
                {t('admin.furniture.add')}
              </Link>
            ) : null
          }
        />
      ) : (
        <>
          {/* Table: tablet and laptop */}
          <div className="card-lux hidden overflow-hidden md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-beige bg-ivory/60 text-xs text-muted">
                <tr>
                  <th className="px-5 py-3 font-medium">{t('admin.furniture.cols.product')}</th>
                  <th className="px-3 py-3 font-medium">{t('admin.furniture.cols.zone')}</th>
                  <th className="px-3 py-3 text-center font-medium">{t('admin.furniture.cols.slot')}</th>
                  <th className="px-3 py-3 text-right font-medium">{t('admin.furniture.cols.price')}</th>
                  <th className="px-3 py-3 font-medium">{t('admin.furniture.cols.active')}</th>
                  <th className="px-3 py-3">
                    <span className="sr-only">{t('admin.furniture.cols.actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-beige">
                <AnimatePresence initial={false}>
                  {visible.map((p) => (
                    <motion.tr key={p.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                      <td className="px-5 py-3">
                        <Link to={`/admin/furniture/${p.id}/edit`} className="group flex items-center gap-4">
                          <ImageWithFallback
                            src={p.thumbnail_url}
                            alt=""
                            showLabel={false}
                            className="h-14 w-14 shrink-0 rounded-xl bg-ivory!"
                            imgClassName="object-contain! p-1"
                          />
                          <span className="min-w-0">
                            <span className="line-clamp-1 font-medium transition-colors group-hover:text-gold-dark">{name(p)}</span>
                            <span className="mt-1 flex items-center gap-2 text-xs text-muted">
                              {[p.width_cm, p.depth_cm, p.height_cm].every(Boolean) &&
                                t('interior.dimensions', { w: p.width_cm, d: p.depth_cm, h: p.height_cm })}
                              <Swatches variants={p.variants} />
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="px-3 py-3 text-ink-soft">
                        {t(`interior.zones.${p.zone}`)}
                        {p.category && <span className="block text-xs text-muted">{t(`interior.categories.${p.category}`)}</span>}
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums">{p.slot}</td>
                      <td className="px-3 py-3 text-right whitespace-nowrap tabular-nums">{formatUzs(p.price_uzs, t)}</td>
                      <td className="px-3 py-3">
                        <Toggle
                          checked={p.is_active}
                          disabled={busyId === p.id}
                          onChange={(v) => toggleActive(p, v)}
                          label={t('admin.furniture.activeLabel', { name: name(p) })}
                        />
                      </td>
                      <td className="px-3 py-3">
                        <RowActions p={p} busy={busyId === p.id} onDelete={setDeleting} />
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
          </div>

          {/* Cards: phone */}
          <ul className="space-y-3 md:hidden">
            {visible.map((p) => (
              <li key={p.id} className="card-lux flex gap-4 p-4">
                <ImageWithFallback
                  src={p.thumbnail_url}
                  alt=""
                  showLabel={false}
                  className="h-20 w-20 shrink-0 rounded-xl bg-ivory!"
                  imgClassName="object-contain! p-1"
                />
                <div className="min-w-0 flex-1">
                  <Link to={`/admin/furniture/${p.id}/edit`} className="line-clamp-2 font-medium">
                    {name(p)}
                  </Link>
                  <p className="mt-1 text-xs text-muted">
                    {t(`interior.zones.${p.zone}`)} · {t('admin.furniture.slotN', { slot: p.slot })}
                  </p>
                  <p className="mt-1 text-sm tabular-nums">{formatUzs(p.price_uzs, t)}</p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <Toggle
                      checked={p.is_active}
                      disabled={busyId === p.id}
                      onChange={(v) => toggleActive(p, v)}
                      label={t('admin.furniture.activeLabel', { name: name(p) })}
                    />
                    <RowActions p={p} busy={busyId === p.id} onDelete={setDeleting} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <ConfirmModal
        open={Boolean(deleting)}
        onClose={() => busyId !== deleting?.id && setDeleting(null)}
        onConfirm={remove}
        busy={busyId === deleting?.id}
        danger
        title={t('admin.furniture.confirmDelete.title')}
        text={deleting ? t('admin.furniture.confirmDelete.text', { name: name(deleting) }) : ''}
        confirmLabel={t('admin.furniture.actions.delete')}
      />
    </Page>
  );
}
