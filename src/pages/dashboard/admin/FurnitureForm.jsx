import { lazy, Suspense, useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import Page from '../../../components/Page';
import Spinner from '../../../components/ui/Spinner';
import { Alert, Toggle } from '../../../components/ui/FormControls';
import { EmptyState, LoadError, PageHeader } from '../../../components/dashboard/DashboardUI';
import { CameraIcon, CheckIcon, ChevronLeftIcon, CloseIcon, CubeIcon, PlusIcon, SofaIcon, UploadIcon } from '../../../components/ui/Icons';
import { useToast } from '../../../components/ui/Toast';
import {
  fetchFurnitureAdmin,
  furnitureErrorKey,
  isGlb,
  localized,
  MATERIALS,
  MAX_VARIANTS,
  MODEL_MAX_MB,
  parseMaterials,
  saveFurniture,
  SLOTS,
  THUMB_MAX_MB,
  ZONES,
} from '../../../lib/furniture';
import { CATEGORIES, COLOR_CODES, COLOR_FAMILIES } from '../../../utils/furnitureFilters';
import { groupDigits } from '../../../utils/format';

// three.js and the preview scene load only when this form is opened.
const ModelPreview = lazy(() => import('../../../components/interior/ModelPreview'));

const LANGS = ['uz', 'ru', 'en'];
const PRICE_MAX = 2_000_000_000;
const NAME_MAX = 120;
const DESCRIPTION_MAX = 2000;
const SIZE_MAX = 1000;
const HEX_RE = /^#[0-9a-f]{6}$/i;

const EMPTY = {
  name_uz: '',
  name_ru: '',
  name_en: '',
  description_uz: '',
  description_ru: '',
  description_en: '',
  price: '',
  category: null,
  colors: [],
  materials: [],
  width: '',
  depth: '',
  height: '',
  zone: 'living',
  slot: null,
  variants: [],
  variantMaterial: null, // GLB material the variants paint; null = the largest
  is_active: true,
};

const fromProduct = (p) => ({
  name_uz: p.name_uz ?? '',
  name_ru: p.name_ru ?? '',
  name_en: p.name_en ?? '',
  description_uz: p.description_uz ?? '',
  description_ru: p.description_ru ?? '',
  description_en: p.description_en ?? '',
  price: p.price_uzs ? String(p.price_uzs) : '',
  category: p.category ?? null,
  colors: p.colors ?? [],
  materials: parseMaterials(p.material),
  width: p.width_cm ? String(p.width_cm) : '',
  depth: p.depth_cm ? String(p.depth_cm) : '',
  height: p.height_cm ? String(p.height_cm) : '',
  zone: p.zone,
  slot: p.slot,
  variants: (p.variants ?? []).map((v) => ({ ...v, key: crypto.randomUUID?.() ?? Math.random() })),
  variantMaterial: p.variant_material ?? null,
  is_active: p.is_active,
});

const newVariant = () => ({ key: crypto.randomUUID?.() ?? Math.random(), name_uz: '', name_ru: '', name_en: '', hex: '#b8975a' });

/** Error keys by field; `variants.<i>` for a variant row. */
function validate(form, { hasModel, modelBroken, hasThumb, takenBy }) {
  const e = {};
  LANGS.forEach((l) => {
    if (!form[`name_${l}`].trim()) e[`name_${l}`] = 'validation.required';
  });
  const price = Number(form.price);
  if (!form.price) e.price = 'validation.required';
  else if (!Number.isInteger(price) || price <= 0 || price > PRICE_MAX) e.price = 'admin.furniture.errors.price';
  if (!form.category) e.category = 'admin.furniture.errors.category';
  ['width', 'depth', 'height'].forEach((k) => {
    const n = Number(form[k]);
    if (!form[k]) e[k] = 'validation.required';
    else if (!Number.isInteger(n) || n < 1 || n > SIZE_MAX) e[k] = 'admin.furniture.errors.size';
  });
  if (!form.slot) e.slot = 'admin.furniture.errors.slot';
  else if (form.is_active && takenBy) e.slot = 'admin.furniture.errors.slotTaken';
  if (!hasModel) e.model = 'admin.furniture.errors.modelRequired';
  else if (modelBroken) e.model = 'admin.furniture.errors.modelBroken';
  if (!hasThumb) e.thumb = 'admin.furniture.errors.thumbRequired';
  form.variants.forEach((v, i) => {
    if (!HEX_RE.test(v.hex) || LANGS.some((l) => !v[`name_${l}`].trim())) e[`variants.${i}`] = 'admin.furniture.errors.variant';
  });
  return e;
}

function Section({ n, title, hint, children, id }) {
  return (
    <section id={id} className="card-lux scroll-mt-28 p-5 sm:p-7">
      <div className="flex items-baseline gap-3">
        <span className="font-serif text-lg text-gold-dark tabular-nums">{n}</span>
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl">{title}</h2>
          {hint && <p className="mt-1 text-sm text-ink-soft">{hint}</p>}
        </div>
      </div>
      <div className="mt-6">{children}</div>
    </section>
  );
}

function FieldLabel({ htmlFor, children, optional }) {
  const { t } = useTranslation();
  return (
    <label htmlFor={htmlFor} className="mb-2 flex items-baseline justify-between gap-2 text-sm font-medium text-ink-soft">
      {children}
      {optional && <span className="text-xs font-normal text-muted">{t('admin.furniture.optional')}</span>}
    </label>
  );
}

function ErrorText({ error }) {
  const { t } = useTranslation();
  if (!error) return null;
  return (
    <p role="alert" className="mt-1.5 text-[0.8rem] text-[#b4483c]">
      {t(error)}
    </p>
  );
}

function PickChip({ on, onClick, children }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm transition-colors ${
        on ? 'border-ink bg-ink text-on-ink' : 'border-beige-dark text-ink-soft hover:border-ink hover:text-ink'
      }`}
    >
      {children}
    </button>
  );
}

/** Drop zone + hidden file input. */
function FilePick({ accept, onFile, children, invalid }) {
  const inputRef = useRef(null);
  const [over, setOver] = useState(false);
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const file = e.dataTransfer.files?.[0];
        if (file) onFile(file);
      }}
      className={`rounded-2xl border border-dashed p-5 text-center transition-colors ${
        over ? 'border-gold bg-[#f7f2e6]' : invalid ? 'border-[#b4483c] bg-[#fbf1ef]' : 'border-beige-dark bg-ivory'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) onFile(file);
        }}
      />
      {children(() => inputRef.current?.click())}
    </div>
  );
}

const mb = (bytes) => (bytes / 1024 / 1024).toFixed(bytes < 1024 * 1024 ? 2 : 1);

export default function FurnitureForm() {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage;
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();
  const uid = useId();

  const [all, setAll] = useState([]);
  const [original, setOriginal] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [lang, setLang] = useState('uz');
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(null); // null | 'model' | 'thumb' | 'save'
  const [formError, setFormError] = useState('');

  // Files: a picked File replaces the saved URL.
  const [modelFile, setModelFile] = useState(null);
  const [modelUrl, setModelUrl] = useState(null);
  const [modelState, setModelState] = useState('idle'); // idle | loading | ready | broken
  const [modelPickError, setModelPickError] = useState('');
  const [modelMaterials, setModelMaterials] = useState([]); // [{ name, weight, paintable }] of the previewed GLB
  const [thumbFile, setThumbFile] = useState(null);
  const [thumbPreview, setThumbPreview] = useState(null);
  const [thumbPickError, setThumbPickError] = useState('');
  const previewRef = useRef(null);

  const load = useCallback(() => {
    setLoading(true);
    setLoadError(false);
    fetchFurnitureAdmin()
      .then((rows) => {
        setAll(rows);
        if (isEdit) {
          const p = rows.find((r) => r.id === id);
          if (!p) return setNotFound(true);
          setOriginal(p);
          setForm(fromProduct(p));
          setModelUrl(p.model_url);
          setModelState(p.model_url ? 'loading' : 'idle');
          setThumbPreview(p.thumbnail_url);
        }
      })
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  useEffect(() => {
    load();
  }, [load]);

  // Revoke blob URLs when they are replaced or the form closes.
  useEffect(() => () => modelUrl?.startsWith('blob:') && URL.revokeObjectURL(modelUrl), [modelUrl]);
  useEffect(() => () => thumbPreview?.startsWith('blob:') && URL.revokeObjectURL(thumbPreview), [thumbPreview]);

  /** Active product (other than this one) in a slot of the chosen zone. */
  const occupant = useCallback(
    (slot) => all.find((p) => p.id !== id && p.is_active && p.zone === form.zone && p.slot === slot) ?? null,
    [all, id, form.zone]
  );

  const takenBy = form.slot ? occupant(form.slot) : null;
  const checks = {
    hasModel: Boolean(modelUrl),
    modelBroken: modelState === 'broken',
    hasThumb: Boolean(thumbPreview),
    takenBy,
  };
  const liveErrors = validate(form, checks);
  const err = (key) => (submitted ? liveErrors[key] : errors[key]);

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const setVariant = (i, patch) =>
    setForm((f) => ({ ...f, variants: f.variants.map((v, j) => (j === i ? { ...v, ...patch } : v)) }));

  const pickModel = async (file) => {
    setModelPickError('');
    if (file.size > MODEL_MAX_MB * 1024 * 1024) return setModelPickError(t('admin.furniture.errors.modelSize', { mb: MODEL_MAX_MB }));
    if (!(await isGlb(file))) return setModelPickError(t('admin.furniture.errors.modelType'));
    setModelFile(file);
    setModelUrl(URL.createObjectURL(file));
    setModelState('loading');
    setModelMaterials([]);
  };

  const pickThumb = (file) => {
    setThumbPickError('');
    if (!file.type.startsWith('image/')) return setThumbPickError(t('admin.furniture.errors.thumbType'));
    if (file.size > THUMB_MAX_MB * 1024 * 1024) return setThumbPickError(t('admin.furniture.errors.thumbSize', { mb: THUMB_MAX_MB }));
    setThumbFile(file);
    setThumbPreview(URL.createObjectURL(file));
  };

  const snapshot = async () => {
    const blob = await previewRef.current?.snapshot();
    if (!blob) return toast.show(t('admin.furniture.errors.generic'));
    const file = new File([blob], 'thumbnail.webp', { type: 'image/webp' });
    setThumbPickError('');
    setThumbFile(file);
    setThumbPreview(URL.createObjectURL(file));
    toast.show(t('admin.furniture.toast.snapshot'));
  };

  const onModelLoaded = useCallback(() => setModelState('ready'), []);
  const onModelError = useCallback(() => setModelState('broken'), []);
  const onModelMaterials = useCallback((list) => {
    setModelMaterials(list);
    // a new model without the chosen material: back to "the largest"
    setForm((f) => (f.variantMaterial && !list.some((m) => m.name === f.variantMaterial) ? { ...f, variantMaterial: null } : f));
  }, []);
  const largestMaterial = modelMaterials.find((m) => m.paintable)?.name ?? modelMaterials[0]?.name ?? null;

  const submit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    setErrors(liveErrors);
    setFormError('');
    const keys = Object.keys(liveErrors);
    if (keys.length) {
      const nameLang = LANGS.find((l) => liveErrors[`name_${l}`]);
      if (nameLang) setLang(nameLang);
      const first = keys[0].startsWith('name_') ? 'sec-names' : document.querySelector(`[data-field="${keys[0].split('.')[0]}"]`)?.id;
      if (first) document.getElementById(first)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      toast.show(t('admin.furniture.errors.fix'));
      return;
    }

    const row = {
      name_uz: form.name_uz.trim().slice(0, NAME_MAX),
      name_ru: form.name_ru.trim().slice(0, NAME_MAX),
      name_en: form.name_en.trim().slice(0, NAME_MAX),
      description_uz: form.description_uz.trim() || null,
      description_ru: form.description_ru.trim() || null,
      description_en: form.description_en.trim() || null,
      price_uzs: Number(form.price),
      category: form.category,
      colors: form.colors,
      material: form.materials.join(',') || null,
      width_cm: Number(form.width),
      depth_cm: Number(form.depth),
      height_cm: Number(form.height),
      zone: form.zone,
      slot: form.slot,
      variants: form.variants.map(({ name_uz, name_ru, name_en, hex }) => ({
        name_uz: name_uz.trim(),
        name_ru: name_ru.trim(),
        name_en: name_en.trim(),
        hex: hex.toLowerCase(),
      })),
      variant_material: form.variants.length ? form.variantMaterial : null,
      is_active: form.is_active,
    };

    try {
      const saved = await saveFurniture({ id: isEdit ? id : null, row, modelFile, thumbFile, original, onStep: setSaving });
      toast.show(t(saved.partial ? 'admin.furniture.toast.partial' : isEdit ? 'admin.furniture.toast.updated' : 'admin.furniture.toast.created'));
      navigate('/admin/furniture', { replace: true });
    } catch (error) {
      setSaving(null);
      setFormError(t(furnitureErrorKey(error)));
      if (error?.code === 'slot_taken') fetchFurnitureAdmin().then(setAll).catch(() => {});
    }
  };

  if (loading) return <Spinner fullPage />;
  if (loadError)
    return (
      <Page>
        <LoadError onRetry={load} />
      </Page>
    );
  if (notFound)
    return (
      <Page>
        <EmptyState
          icon={SofaIcon}
          title={t('admin.furniture.notFound')}
          action={
            <Link to="/admin/furniture" className="btn btn-outline">
              {t('admin.furniture.back')}
            </Link>
          }
        />
      </Page>
    );

  const busy = saving !== null;
  const langHasError = (l) => Boolean(err(`name_${l}`));

  return (
    <Page className="space-y-7">
      <Link to="/admin/furniture" className="inline-flex items-center gap-1.5 text-sm text-ink-soft transition-colors hover:text-ink">
        <ChevronLeftIcon className="h-4 w-4" />
        {t('admin.furniture.back')}
      </Link>
      <PageHeader
        eyebrow={t('interior.brand')}
        title={isEdit ? t('admin.furniture.form.editTitle') : t('admin.furniture.form.newTitle')}
        subtitle={isEdit && original ? localized(original, 'name', lng) : t('admin.furniture.form.subtitle')}
      />

      <form onSubmit={submit} noValidate className="space-y-5">
        {/* 1. Names and descriptions */}
        <Section id="sec-names" n="01" title={t('admin.furniture.form.names')} hint={t('admin.furniture.form.namesHint')}>
          <div role="tablist" aria-label={t('admin.furniture.form.language')} className="inline-flex rounded-full border border-beige bg-ivory p-1">
            {LANGS.map((l) => (
              <button
                key={l}
                type="button"
                role="tab"
                aria-selected={lang === l}
                onClick={() => setLang(l)}
                className={`flex min-h-9 items-center gap-1.5 rounded-full px-4 text-sm transition-colors duration-300 ${
                  lang === l ? 'bg-ink text-on-ink' : 'text-ink-soft hover:text-ink'
                }`}
              >
                {t(`languages.${l}`)}
                {langHasError(l) ? (
                  <span className="h-1.5 w-1.5 rounded-full bg-[#c5594c]" aria-label={t('admin.furniture.form.langMissing')} />
                ) : form[`name_${l}`].trim() ? (
                  <CheckIcon className={`h-3.5 w-3.5 ${lang === l ? 'text-white/70' : 'text-[#3f6b4a]'}`} />
                ) : null}
              </button>
            ))}
          </div>

          <div className="mt-5 grid gap-5">
            <div>
              <FieldLabel htmlFor={`${uid}-name`}>{t('admin.furniture.fields.name')}</FieldLabel>
              <input
                id={`${uid}-name`}
                lang={l2html(lang)}
                value={form[`name_${lang}`]}
                onChange={(e) => set(`name_${lang}`)(e.target.value)}
                maxLength={NAME_MAX}
                placeholder={t(`admin.furniture.placeholders.name_${lang}`)}
                className="input-lux"
                aria-invalid={err(`name_${lang}`) ? 'true' : 'false'}
              />
              <ErrorText error={err(`name_${lang}`)} />
            </div>
            <div>
              <FieldLabel htmlFor={`${uid}-desc`} optional>
                {t('admin.furniture.fields.description')}
              </FieldLabel>
              <textarea
                id={`${uid}-desc`}
                lang={l2html(lang)}
                rows={4}
                value={form[`description_${lang}`]}
                onChange={(e) => set(`description_${lang}`)(e.target.value)}
                maxLength={DESCRIPTION_MAX}
                className="input-lux resize-y"
              />
            </div>
          </div>
        </Section>

        {/* 2. Price, material, size */}
        <Section n="02" title={t('admin.furniture.form.details')}>
          <div className="grid gap-5 sm:grid-cols-2">
            <div id="f-price" data-field="price" className="scroll-mt-28">
              <FieldLabel htmlFor={`${uid}-price`}>{t('admin.furniture.fields.price')}</FieldLabel>
              <div className="relative">
                <input
                  id={`${uid}-price`}
                  inputMode="numeric"
                  autoComplete="off"
                  value={form.price ? groupDigits(form.price) : ''}
                  onChange={(e) => set('price')(e.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 10))}
                  placeholder="12 490 000"
                  className="input-lux pr-16 tabular-nums"
                  aria-invalid={err('price') ? 'true' : 'false'}
                />
                <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm text-muted">
                  {t('interior.currency')}
                </span>
              </div>
              <ErrorText error={err('price')} />
            </div>

            <div className="grid grid-cols-3 gap-3">
              {['width', 'depth', 'height'].map((k) => (
                <div key={k} id={`f-${k}`} data-field={k} className="scroll-mt-28">
                  <FieldLabel htmlFor={`${uid}-${k}`}>{t(`admin.furniture.fields.${k}`)}</FieldLabel>
                  <input
                    id={`${uid}-${k}`}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={SIZE_MAX}
                    step={1}
                    value={form[k]}
                    onChange={(e) => set(k)(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder={t('admin.furniture.placeholders.cm')}
                    className="input-lux tabular-nums"
                    aria-invalid={err(k) ? 'true' : 'false'}
                  />
                  <ErrorText error={err(k)} />
                </div>
              ))}
            </div>
          </div>

          <fieldset id="f-category" data-field="category" className="mt-6 scroll-mt-28">
            <legend className="mb-3 text-sm font-medium text-ink-soft">{t('admin.furniture.fields.category')}</legend>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((c) => (
                <PickChip key={c} on={form.category === c} onClick={() => set('category')(c)}>
                  {t(`interior.categories.${c}`)}
                </PickChip>
              ))}
            </div>
            <ErrorText error={err('category')} />
          </fieldset>

          <fieldset className="mt-6">
            <legend className="mb-3 flex w-full items-baseline justify-between text-sm font-medium text-ink-soft">
              {t('admin.furniture.fields.colors')}
              <span className="text-xs font-normal text-muted">{t('admin.furniture.optional')}</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {COLOR_CODES.map((c) => {
                const on = form.colors.includes(c);
                return (
                  <PickChip key={c} on={on} onClick={() => set('colors')(on ? form.colors.filter((x) => x !== c) : [...form.colors, c])}>
                    <span className="h-3.5 w-3.5 rounded-full border border-black/15 ring-1 ring-white/20" style={{ backgroundColor: COLOR_FAMILIES[c] }} aria-hidden />
                    {t(`interior.colors.${c}`)}
                  </PickChip>
                );
              })}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted">{t('admin.furniture.form.colorsHint')}</p>
          </fieldset>

          <fieldset className="mt-6">
            <legend className="mb-3 flex w-full items-baseline justify-between text-sm font-medium text-ink-soft">
              {t('admin.furniture.fields.material')}
              <span className="text-xs font-normal text-muted">{t('admin.furniture.optional')}</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {MATERIALS.map((m) => {
                const on = form.materials.includes(m);
                return (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={on}
                    onClick={() => set('materials')(on ? form.materials.filter((x) => x !== m) : [...form.materials, m])}
                    className={`rounded-full border px-3.5 py-1.5 text-sm transition-colors ${
                      on ? 'border-ink bg-ink text-on-ink' : 'border-beige-dark text-ink-soft hover:border-ink hover:text-ink'
                    }`}
                  >
                    {t(`interior.materials.${m}`)}
                  </button>
                );
              })}
              {form.materials
                .filter((m) => !MATERIALS.includes(m))
                .map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed
                    onClick={() => set('materials')(form.materials.filter((x) => x !== m))}
                    className="rounded-full border border-ink bg-ink px-3.5 py-1.5 text-sm text-on-ink"
                  >
                    {m}
                  </button>
                ))}
            </div>
          </fieldset>
        </Section>

        {/* 3. Showroom placement */}
        <Section n="03" title={t('admin.furniture.form.placement')} hint={t('admin.furniture.form.placementHint')}>
          <fieldset>
            <legend className="mb-3 text-sm font-medium text-ink-soft">{t('admin.furniture.fields.zone')}</legend>
            <div className="flex flex-wrap gap-2">
              {ZONES.map((z) => (
                <button
                  key={z}
                  type="button"
                  aria-pressed={form.zone === z}
                  onClick={() => setForm((f) => ({ ...f, zone: z, slot: f.zone === z ? f.slot : null }))}
                  className={`rounded-full border px-4 py-2 text-sm transition-colors ${
                    form.zone === z ? 'border-ink bg-ink text-on-ink' : 'border-beige-dark text-ink-soft hover:border-ink hover:text-ink'
                  }`}
                >
                  {t(`interior.zones.${z}`)}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset id="f-slot" data-field="slot" className="mt-6 scroll-mt-28">
            <legend className="mb-3 text-sm font-medium text-ink-soft">{t('admin.furniture.fields.slot')}</legend>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {SLOTS.map((s) => {
                const p = occupant(s);
                const blocked = Boolean(p) && form.is_active;
                const selected = form.slot === s;
                return (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={selected}
                    disabled={blocked}
                    onClick={() => set('slot')(s)}
                    className={`flex min-h-24 flex-col items-start justify-between rounded-2xl border p-3.5 text-left transition-colors ${
                      selected
                        ? 'border-ink bg-ink text-on-ink'
                        : blocked
                          ? 'cursor-not-allowed border-beige bg-ivory text-muted'
                          : 'border-beige-dark bg-surface hover:border-ink'
                    }`}
                  >
                    <span className="font-serif text-2xl leading-none tabular-nums">{s}</span>
                    <span className={`line-clamp-2 text-xs ${selected ? 'text-white/75' : p ? 'text-muted' : 'text-[#3f6b4a]'}`}>
                      {p ? t('admin.furniture.slotTakenBy', { name: localized(p, 'name', lng) }) : t('admin.furniture.slotFree')}
                    </span>
                  </button>
                );
              })}
            </div>
            <ErrorText error={err('slot')} />
          </fieldset>

          <div className="mt-6 rounded-2xl bg-ivory p-4">
            <Toggle checked={form.is_active} onChange={set('is_active')}>
              {t('admin.furniture.fields.active')}
            </Toggle>
            <p className="mt-2 text-xs leading-relaxed text-muted">{t('admin.furniture.form.activeHint')}</p>
          </div>
        </Section>

        {/* 4. 3D model + thumbnail */}
        <Section n="04" title={t('admin.furniture.form.model')} hint={t('admin.furniture.form.modelHint', { mb: MODEL_MAX_MB })}>
          <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
            <div id="f-model" data-field="model" className="scroll-mt-28 space-y-3">
              <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-beige bg-gradient-to-b from-surface to-ivory">
                {modelUrl ? (
                  <>
                    <Suspense fallback={null}>
                      <ModelPreview
                        ref={previewRef}
                        url={modelUrl}
                        onLoaded={onModelLoaded}
                        onError={onModelError}
                        onMaterials={onModelMaterials}
                      />
                    </Suspense>
                    {modelState === 'loading' && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="h-8 w-8 animate-spin rounded-full border-2 border-beige-dark border-t-gold" />
                      </div>
                    )}
                    {modelState === 'broken' && (
                      <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-[#8f3a30]">
                        {t('admin.furniture.errors.modelBroken')}
                      </div>
                    )}
                    {modelState === 'ready' && (
                      <p className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-surface/85 px-3 py-1 text-xs text-ink-soft">
                        {t('admin.furniture.form.rotateHint')}
                      </p>
                    )}
                  </>
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-muted">
                    <CubeIcon className="h-10 w-10" />
                    <span className="text-sm">{t('admin.furniture.form.noModel')}</span>
                  </div>
                )}
              </div>

              <FilePick accept=".glb,model/gltf-binary" onFile={pickModel} invalid={Boolean(err('model') || modelPickError)}>
                {(open) => (
                  <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-between sm:text-left">
                    <div className="min-w-0 text-sm">
                      <p className="font-medium text-ink">
                        {modelFile ? modelFile.name : modelUrl ? t('admin.furniture.form.modelSaved') : t('admin.furniture.form.dropModel')}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        {modelFile ? t('admin.furniture.form.fileSize', { mb: mb(modelFile.size) }) : t('admin.furniture.form.modelRules', { mb: MODEL_MAX_MB })}
                      </p>
                    </div>
                    <button type="button" onClick={open} className="btn btn-outline shrink-0 px-4 py-2 text-xs">
                      <UploadIcon className="h-4 w-4" />
                      {modelUrl ? t('admin.furniture.form.replace') : t('admin.furniture.form.choose')}
                    </button>
                  </div>
                )}
              </FilePick>
              {modelPickError && <p role="alert" className="text-[0.8rem] text-[#b4483c]">{modelPickError}</p>}
              <ErrorText error={!modelPickError && err('model')} />
            </div>

            <div id="f-thumb" data-field="thumb" className="scroll-mt-28 space-y-3">
              <p className="text-sm font-medium text-ink-soft">{t('admin.furniture.fields.thumbnail')}</p>
              <div className="relative aspect-square overflow-hidden rounded-2xl border border-beige bg-ivory">
                {thumbPreview ? (
                  <img src={thumbPreview} alt="" className="h-full w-full object-contain p-3" />
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted">
                    <CameraIcon className="h-8 w-8" />
                    <span className="px-6 text-center text-xs">{t('admin.furniture.form.noThumb')}</span>
                  </div>
                )}
              </div>
              <div className="grid gap-2">
                <button
                  type="button"
                  disabled={modelState !== 'ready'}
                  onClick={snapshot}
                  className="btn btn-gold px-4 py-2.5 text-xs"
                >
                  <CameraIcon className="h-4 w-4" />
                  {t('admin.furniture.form.snapshot')}
                </button>
                <FilePick accept="image/png,image/jpeg,image/webp" onFile={pickThumb} invalid={Boolean(err('thumb') || thumbPickError)}>
                  {(open) => (
                    <button type="button" onClick={open} className="btn btn-ghost w-full px-4 py-1.5 text-xs">
                      <UploadIcon className="h-4 w-4" />
                      {t('admin.furniture.form.uploadThumb')}
                    </button>
                  )}
                </FilePick>
              </div>
              {thumbPickError && <p role="alert" className="text-[0.8rem] text-[#b4483c]">{thumbPickError}</p>}
              <ErrorText error={!thumbPickError && err('thumb')} />
            </div>
          </div>
        </Section>

        {/* 5. Colour variants */}
        <Section n="05" title={t('admin.furniture.form.variants')} hint={t('admin.furniture.form.variantsHint')}>
          <ul className="space-y-3">
            <AnimatePresence initial={false}>
              {form.variants.map((v, i) => (
                <motion.li
                  key={v.key}
                  id={`f-variants-${i}`}
                  data-field="variants"
                  layout
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className={`rounded-2xl border p-3.5 ${err(`variants.${i}`) ? 'border-[#e7c3bd] bg-[#fbf1ef]' : 'border-beige bg-ivory'}`}
                >
                  <div className="grid gap-3 sm:grid-cols-[9.5rem_1fr_1fr_1fr_auto] sm:items-center">
                    <div className="flex items-center gap-2">
                      <label className="relative h-11 w-11 shrink-0 cursor-pointer overflow-hidden rounded-full border border-beige-dark" style={{ background: HEX_RE.test(v.hex) ? v.hex : '#ffffff' }}>
                        <span className="sr-only">{t('admin.furniture.variant.color')}</span>
                        <input
                          type="color"
                          value={HEX_RE.test(v.hex) ? v.hex : '#ffffff'}
                          onChange={(e) => setVariant(i, { hex: e.target.value })}
                          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                        />
                      </label>
                      <input
                        value={v.hex}
                        onChange={(e) => {
                          const raw = e.target.value.trim();
                          setVariant(i, { hex: (raw.startsWith('#') ? raw : `#${raw}`).slice(0, 7) });
                        }}
                        aria-label={t('admin.furniture.variant.hex')}
                        className="input-lux px-3 font-mono text-xs uppercase"
                        spellCheck={false}
                      />
                    </div>
                    {LANGS.map((l) => (
                      <input
                        key={l}
                        lang={l2html(l)}
                        value={v[`name_${l}`]}
                        onChange={(e) => setVariant(i, { [`name_${l}`]: e.target.value })}
                        maxLength={40}
                        placeholder={t(`admin.furniture.variant.placeholder_${l}`)}
                        aria-label={t('admin.furniture.variant.name', { lang: t(`languages.${l}`) })}
                        className="input-lux"
                      />
                    ))}
                    <button
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, variants: f.variants.filter((_, j) => j !== i) }))}
                      aria-label={t('admin.furniture.variant.remove')}
                      className="flex h-10 w-10 items-center justify-center justify-self-end rounded-full text-muted transition-colors hover:bg-surface hover:text-[#a2473c]"
                    >
                      <CloseIcon className="h-4 w-4" />
                    </button>
                  </div>
                  <ErrorText error={err(`variants.${i}`)} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          {form.variants.length === 0 && <p className="text-sm text-muted">{t('admin.furniture.form.noVariants')}</p>}
          {form.variants.length > 0 && (
            <div className="mt-5 rounded-2xl border border-beige bg-surface p-4">
              <label htmlFor="f-variant-material" className="block text-sm font-medium text-ink-soft">
                {t('admin.furniture.form.variantMaterial')}
              </label>
              <select
                id="f-variant-material"
                value={form.variantMaterial ?? ''}
                onChange={(e) => set('variantMaterial')(e.target.value || null)}
                disabled={!modelMaterials.length && !form.variantMaterial}
                className="input-lux mt-2"
              >
                <option value="">
                  {largestMaterial
                    ? t('admin.furniture.form.variantMaterialAuto', { name: largestMaterial })
                    : t('admin.furniture.form.variantMaterialAutoBare')}
                </option>
                {/* the saved choice stays listed while the model loads */}
                {form.variantMaterial && !modelMaterials.some((m) => m.name === form.variantMaterial) && (
                  <option value={form.variantMaterial}>{form.variantMaterial}</option>
                )}
                {modelMaterials.map((m) => (
                  <option key={m.name} value={m.name}>
                    {m.name || t('admin.furniture.form.variantMaterialUnnamed')}
                    {m.paintable ? '' : ` — ${t('admin.furniture.form.variantMaterialGlass')}`}
                  </option>
                ))}
              </select>
              <p className="mt-2 text-xs leading-relaxed text-muted">
                {modelMaterials.length ? t('admin.furniture.form.variantMaterialHint') : t('admin.furniture.form.variantMaterialNoModel')}
              </p>
            </div>
          )}
          {form.variants.length < MAX_VARIANTS && (
            <button
              type="button"
              onClick={() => set('variants')([...form.variants, newVariant()])}
              className="btn btn-outline mt-4 px-4 py-2 text-xs"
            >
              <PlusIcon className="h-4 w-4" />
              {t('admin.furniture.variant.add')}
            </button>
          )}
        </Section>

        <Alert>{formError}</Alert>

        <div className="sticky bottom-4 z-10 flex flex-col-reverse gap-3 rounded-3xl border border-beige bg-surface/95 p-3 shadow-lg backdrop-blur sm:flex-row sm:items-center sm:justify-end">
          <Link to="/admin/furniture" className="btn btn-ghost">
            {t('common.cancel')}
          </Link>
          <button type="submit" disabled={busy} className="btn btn-primary min-w-48">
            {busy && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />}
            {busy ? t(`admin.furniture.saving.${saving}`) : isEdit ? t('admin.furniture.form.save') : t('admin.furniture.form.create')}
          </button>
        </div>
      </form>
    </Page>
  );
}

/** "uz" → "uz-Latn" for spell checkers. */
function l2html(l) {
  return l === 'uz' ? 'uz-Latn' : l;
}
