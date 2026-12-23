import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Page from '../../../components/Page';
import { DiscountTag, OldPrice } from '../../../components/interior/BundleCard';
import { QtyStepper } from '../../../components/showroom/CartPanel';
import { ConfirmModal, EmptyState, LoadError, PageHeader } from '../../../components/dashboard/DashboardUI';
import { Alert, SubmitButton, TextField, Toggle } from '../../../components/ui/FormControls';
import ImageWithFallback from '../../../components/ui/ImageWithFallback';
import { CloseIcon, LayersIcon, PencilIcon, PlusIcon, TrashIcon } from '../../../components/ui/Icons';
import Modal from '../../../components/ui/Modal';
import Spinner from '../../../components/ui/Spinner';
import { useToast } from '../../../components/ui/Toast';
import { BUNDLE_MAX, BUNDLE_MIN, bundlePrice, deleteBundle, DISCOUNT_MAX, fetchBundlesAdmin, isBundleAvailable, saveBundle, setBundleActive } from '../../../lib/bundles';
import { isMissingSchema } from '../../../lib/dbErrors';
import { fetchFurnitureAdmin, localized } from '../../../lib/furniture';
import { formatUzs } from '../../../utils/format';

const LANGS = ['uz', 'ru', 'en'];

/** Admin → Komplektlar: bundles of products with a discount. */
export default function AdminBundles() {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage;
  const toast = useToast();
  const [state, setState] = useState({ status: 'loading', bundles: [], products: [] });
  const [editing, setEditing] = useState(null); // null | 'new' | bundle
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setState((s) => ({ ...s, status: 'loading' }));
    try {
      const [bundles, products] = await Promise.all([fetchBundlesAdmin(), fetchFurnitureAdmin()]);
      setState({ status: 'ready', bundles, products });
    } catch (err) {
      setState({ status: isMissingSchema(err) ? 'missing' : 'error', bundles: [], products: [] });
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const { status, bundles, products } = state;
  const closeEditor = useCallback(() => setEditing(null), []);

  const toggle = async (b, is_active) => {
    const apply = (v) => setState((s) => ({ ...s, bundles: s.bundles.map((x) => (x.id === b.id ? { ...x, is_active: v } : x)) }));
    apply(is_active);
    try {
      await setBundleActive(b.id, is_active);
    } catch {
      apply(!is_active);
      toast.show(t('admin.bundles.errors.save'));
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await deleteBundle(deleting.id);
      setState((s) => ({ ...s, bundles: s.bundles.filter((x) => x.id !== deleting.id) }));
      toast.show(t('admin.bundles.toast.deleted'));
    } catch {
      toast.show(t('admin.bundles.errors.delete'));
    } finally {
      setBusy(false);
      setDeleting(null);
    }
  };

  const newButton = (
    <button type="button" onClick={() => setEditing('new')} className="btn btn-primary">
      <PlusIcon className="h-4 w-4" />
      {t('admin.bundles.new')}
    </button>
  );

  return (
    <Page className="space-y-8">
      <PageHeader eyebrow={t('interior.brand')} title={t('admin.bundles.title')} subtitle={t('admin.bundles.subtitle')} action={status === 'ready' && newButton} />
      {status === 'loading' ? (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      ) : status === 'error' ? (
        <LoadError onRetry={() => load()} />
      ) : status === 'missing' ? (
        <Alert type="info">{t('admin.bundles.missing')}</Alert>
      ) : bundles.length === 0 ? (
        <EmptyState icon={LayersIcon} title={t('admin.bundles.empty.title')} text={t('admin.bundles.empty.text')} action={newButton} />
      ) : (
        <ul className="space-y-4">
          {bundles.map((b) => (
            <li key={b.id} className="card-lux p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
                <div className="flex shrink-0 -space-x-3">
                  {b.items.map(({ product }) => (
                    <ImageWithFallback
                      key={product.id}
                      src={product.thumbnail_url}
                      alt=""
                      showLabel={false}
                      className="furn-tile h-14 w-14 rounded-xl border-2 border-surface"
                      imgClassName="object-contain! p-1"
                    />
                  ))}
                </div>
                <div className="min-w-0 flex-1 basis-56">
                  <p className="flex flex-wrap items-center gap-2 font-medium text-ink">
                    {localized(b, 'name', lng)} <DiscountTag percent={b.discount_percent} />
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    {b.items.map((i) => localized(i.product, 'name', lng) + (i.qty > 1 ? ` ×${i.qty}` : '')).join(', ')}
                  </p>
                  <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2 text-sm">
                    <span className="font-medium text-ink tabular-nums">{formatUzs(b.price, t)}</span>
                    <OldPrice value={b.list_price} className="text-xs" />
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Toggle checked={b.is_active} onChange={(v) => toggle(b, v)} label={t('admin.bundles.fields.active')} className="mr-2" />
                  <button type="button" onClick={() => setEditing(b)} aria-label={t('admin.bundles.edit')} title={t('admin.bundles.edit')} className="flex h-10 w-10 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-ivory hover:text-ink">
                    <PencilIcon className="h-[1.1rem] w-[1.1rem]" />
                  </button>
                  <button type="button" onClick={() => setDeleting(b)} aria-label={t('admin.bundles.delete.confirm')} title={t('admin.bundles.delete.confirm')} className="flex h-10 w-10 items-center justify-center rounded-full text-[#a2473c] transition-colors hover:bg-[#fbf1ef]">
                    <TrashIcon className="h-[1.1rem] w-[1.1rem]" />
                  </button>
                </div>
              </div>
              {b.is_active && !isBundleAvailable(b) && (
                <p className="mt-4 rounded-xl border border-[#d9cfb4] bg-[#f7f2e6] px-4 py-2.5 text-xs text-[#5e4d28]">{t('admin.bundles.unavailable')}</p>
              )}
            </li>
          ))}
        </ul>
      )}

      <Modal open={Boolean(editing)} onClose={closeEditor} size="max-w-3xl" title={t(editing === 'new' ? 'admin.bundles.new' : 'admin.bundles.edit')}>
        {editing && (
          <BundleEditor
            bundle={editing === 'new' ? null : editing}
            products={products}
            onCancel={closeEditor}
            onSaved={() => {
              closeEditor();
              toast.show(t('admin.bundles.toast.saved'));
              load(true);
            }}
          />
        )}
      </Modal>
      <ConfirmModal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        title={t('admin.bundles.delete.title')}
        text={t('admin.bundles.delete.text')}
        confirmLabel={t('admin.bundles.delete.confirm')}
        danger
        busy={busy}
      />
    </Page>
  );
}

function BundleEditor({ bundle, products, onSaved, onCancel }) {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage;
  const pickId = useId();
  const [form, setForm] = useState(() =>
    Object.fromEntries([
      ...LANGS.flatMap((l) => [
        [`name_${l}`, bundle?.[`name_${l}`] ?? ''],
        [`description_${l}`, bundle?.[`description_${l}`] ?? ''],
      ]),
      ['discount', String(bundle?.discount_percent ?? 10)],
      ['is_active', bundle?.is_active ?? true],
    ])
  );
  const [items, setItems] = useState(() => bundle?.items.map(({ product, qty }) => ({ product, qty })) ?? []);
  const [errors, setErrors] = useState({});
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const set = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: null }));
  };
  const free = useMemo(() => products.filter((p) => p.is_active && !items.some((i) => i.product.id === p.id)), [products, items]);
  const percent = Number(form.discount);
  const percentOk = Number.isInteger(percent) && percent >= 1 && percent <= DISCOUNT_MAX;
  const price = bundlePrice(items, percentOk ? percent : 0);

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    for (const l of LANGS) if (form[`name_${l}`].trim().length < 2) found[`name_${l}`] = 'admin.bundles.errors.name';
    if (!percentOk) found.discount = 'admin.bundles.errors.discount';
    if (items.length < BUNDLE_MIN) found.items = 'admin.bundles.errors.items';
    setErrors(found);
    setFailed(false);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const { discount, ...row } = form;
      await saveBundle(bundle?.id ?? null, { ...row, discount_percent: percent }, items);
      onSaved();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        {LANGS.map((l) => (
          <TextField key={l} label={t(`admin.bundles.fields.name_${l}`)} value={form[`name_${l}`]} maxLength={80} onChange={(e) => set(`name_${l}`)(e.target.value)} error={errors[`name_${l}`] && t(errors[`name_${l}`])} />
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {LANGS.map((l) => (
          <label key={l} className="block text-sm font-medium text-ink-soft">
            {t(`admin.bundles.fields.description_${l}`)}
            <textarea rows={3} maxLength={300} value={form[`description_${l}`]} onChange={(e) => set(`description_${l}`)(e.target.value)} className="input-lux mt-2 resize-y font-normal" />
          </label>
        ))}
      </div>

      <div>
        <label htmlFor={pickId} className="mb-2 flex justify-between text-sm font-medium text-ink-soft">
          {t('admin.bundles.fields.items')}
          <span className="text-xs font-normal text-muted tabular-nums">
            {items.length}/{BUNDLE_MAX}
          </span>
        </label>
        {items.length > 0 && (
          <ul className="mb-3 divide-y divide-beige rounded-2xl border border-beige">
            {items.map(({ product, qty }) => {
              const name = localized(product, 'name', lng);
              return (
                <li key={product.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                  <ImageWithFallback src={product.thumbnail_url} alt="" showLabel={false} className="furn-tile h-11 w-11 shrink-0 rounded-lg" imgClassName="object-contain! p-0.5" />
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block truncate text-ink">{name}</span>
                    <span className="text-xs text-muted tabular-nums">{product.is_active ? formatUzs(product.price_uzs, t) : t('admin.bundles.offSale')}</span>
                  </span>
                  <QtyStepper size="sm" value={qty} label={t('interior.cart.qty')} onChange={(n) => setItems((list) => list.map((i) => (i.product.id === product.id ? { ...i, qty: n } : i)))} />
                  <button type="button" onClick={() => setItems((list) => list.filter((i) => i.product.id !== product.id))} aria-label={t('interior.cart.remove', { name })} className="flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-ivory hover:text-[#a2473c]">
                    <CloseIcon className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <select
          id={pickId}
          value=""
          disabled={items.length >= BUNDLE_MAX}
          onChange={(e) => {
            const product = free.find((p) => p.id === e.target.value);
            if (product) setItems((list) => [...list, { product, qty: 1 }]);
            setErrors((x) => ({ ...x, items: null }));
          }}
          className="input-lux"
        >
          <option value="">{t('admin.bundles.pick')}</option>
          {free.map((p) => (
            <option key={p.id} value={p.id}>
              {localized(p, 'name', lng)} · {formatUzs(p.price_uzs, t)}
            </option>
          ))}
        </select>
        {errors.items && (
          <p role="alert" className="mt-1.5 text-[0.8rem] text-[#b4483c]">
            {t(errors.items, { min: BUNDLE_MIN })}
          </p>
        )}
      </div>

      <div className="grid items-start gap-5 sm:grid-cols-2">
        <TextField
          label={t('admin.bundles.fields.discount')}
          inputMode="numeric"
          value={form.discount}
          onChange={(e) => set('discount')(e.target.value.replace(/\D/g, '').slice(0, 2))}
          error={errors.discount && t(errors.discount, { max: DISCOUNT_MAX })}
        />
        <div className="rounded-2xl bg-ivory px-4 py-3">
          <p className="text-xs text-muted">{t('admin.bundles.price')}</p>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
            <span className="text-lg font-medium text-ink tabular-nums">{formatUzs(price.price, t)}</span>
            {price.list_price > price.price && <OldPrice value={price.list_price} className="text-xs" />}
          </p>
        </div>
      </div>
      <Toggle checked={form.is_active} onChange={set('is_active')}>
        {t('admin.bundles.fields.active')}
      </Toggle>
      <Alert>{failed && t('admin.bundles.errors.save')}</Alert>
      <div className="grid gap-3 sm:grid-cols-2">
        <button type="button" onClick={onCancel} disabled={busy} className="btn btn-outline">
          {t('common.cancel')}
        </button>
        <SubmitButton loading={busy}>{t('admin.bundles.save')}</SubmitButton>
      </div>
    </form>
  );
}
