import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import Page, { EASE_LUX } from '../../../components/Page';
import { EmptyState, PageHeader, StatusBadge } from '../../../components/dashboard/DashboardUI';
import { Alert, TextField } from '../../../components/ui/FormControls';
import Spinner from '../../../components/ui/Spinner';
import LazyMap, { LocationPicker } from '../../../components/map/LazyMap';
import { AMENITY_ICONS } from '../../../components/property/amenities';
import { ArrowRightIcon, CheckIcon, ChevronLeftIcon, ListIcon } from '../../../components/ui/Icons';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../components/ui/Toast';
import { displayStatus, fetchMyProperty, saveProperty } from '../../../lib/listings';
import { sized } from '../../../lib/images';
import { CONDITIONS, LISTING_TYPES, PROPERTY_TYPES } from '../../../utils/propertyFilters';
import { formatArea, formatPrice } from '../../../utils/format';
import { locate } from '../../../utils/geo';
import { CITIES, EMPTY_FORM, validateStep } from '../../../utils/listingRules';
import PhotoUploader, { photoFromImage } from './PhotoUploader';

const STEPS = ['basic', 'location', 'details', 'photos', 'review'];
const AMENITIES = Object.keys(AMENITY_ICONS);

const str = (v) => (v == null ? '' : String(v));
const fromRow = (p) => ({
  title: p.title ?? '',
  description: p.description ?? '',
  listing_type: p.listing_type,
  property_type: p.property_type,
  price: str(p.price && Number(p.price)),
  city: p.city ?? '',
  district: p.district ?? '',
  address: p.address ?? '',
  latitude: str(p.latitude),
  longitude: str(p.longitude),
  bedrooms: str(p.bedrooms),
  area_m2: str(p.area_m2 && Number(p.area_m2)),
  floor: str(p.floor),
  total_floors: str(p.total_floors),
  condition: p.condition ?? '',
  amenities: p.amenities ?? [],
  has_3d_tour: Boolean(p.has_3d_tour),
});

/* ---------------------------------------------------------- small inputs */

function Choice({ label, options, value, onChange, render, error }) {
  const id = useId();
  return (
    <fieldset>
      <legend id={id} className="mb-2 block text-sm font-medium text-ink-soft">
        {label}
      </legend>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-labelledby={id}>
        {options.map((opt) => (
          <button
            key={opt}
            type="button"
            role="radio"
            aria-checked={value === opt}
            onClick={() => onChange(opt)}
            className={`rounded-full border px-4 py-2.5 text-sm transition-colors duration-300 ${
              value === opt ? 'border-ink bg-ink text-on-ink' : 'border-beige-dark bg-surface text-ink-soft hover:border-ink/50'
            }`}
          >
            {render(opt)}
          </button>
        ))}
      </div>
      {error && <p className="mt-1.5 text-[0.8rem] text-[#b4483c]">{error}</p>}
    </fieldset>
  );
}

function TextArea({ label, error, hint, ...props }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-ink-soft">
        {label}
      </label>
      <textarea id={id} rows={6} className="input-lux resize-y leading-relaxed" aria-invalid={error ? 'true' : 'false'} {...props} />
      <div className="mt-1.5 flex justify-between gap-3 text-[0.8rem]">
        <span className="text-[#b4483c]">{error}</span>
        {hint && <span className="text-muted">{hint}</span>}
      </div>
    </div>
  );
}

/** Optional: click the map to mark the exact place. */
function PlaceField({ form, onChange, error }) {
  const { t } = useTranslation();
  const marked = form.latitude !== '' && form.longitude !== '';
  return (
    <fieldset>
      <legend className="mb-1 block text-sm font-medium text-ink-soft">{t('listingForm.place.label')}</legend>
      <p className="mb-3 text-sm text-muted">{t('listingForm.place.hint')}</p>
      <LazyMap className="h-80 sm:h-96">
        <LocationPicker
          value={marked ? { lat: Number(form.latitude), lng: Number(form.longitude) } : null}
          near={locate({ city: form.city, district: form.district })}
          onChange={({ lat, lng }) => onChange(String(lat), String(lng))}
        />
      </LazyMap>
      <div className="mt-2 flex min-h-11 flex-wrap items-center justify-between gap-x-4 text-sm" aria-live="polite">
        <span className={marked ? 'text-ink tabular-nums' : 'text-muted'}>
          {marked ? `${t('listingForm.place.marked')}: ${form.latitude}, ${form.longitude}` : t('listingForm.place.empty')}
        </span>
        {marked && (
          <button type="button" onClick={() => onChange('', '')} className="btn btn-ghost px-4 py-2">
            {t('listingForm.place.remove')}
          </button>
        )}
      </div>
      {error && <p className="text-[0.8rem] text-[#b4483c]">{error}</p>}
    </fieldset>
  );
}

function Stepper({ step, maxReached, onGo }) {
  const { t } = useTranslation();
  return (
    <ol className="grid grid-cols-5 gap-2">
      {STEPS.map((key, i) => {
        const done = i < step;
        const active = i === step;
        const reachable = i <= maxReached;
        return (
          <li key={key}>
            <button
              type="button"
              disabled={!reachable}
              onClick={() => onGo(i)}
              aria-current={active ? 'step' : undefined}
              className="group flex w-full flex-col gap-2 text-left disabled:cursor-default"
            >
              <span className="relative block h-1 overflow-hidden rounded-full bg-beige">
                <motion.span
                  className="absolute inset-y-0 left-0 bg-ink"
                  initial={false}
                  animate={{ width: done || active ? '100%' : '0%' }}
                  transition={{ duration: 0.5, ease: EASE_LUX }}
                  style={{ backgroundColor: active ? 'var(--color-gold)' : undefined }}
                />
              </span>
              <span className="flex items-center gap-1.5 text-xs">
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[0.65rem] ${
                    done ? 'bg-ink text-on-ink' : active ? 'bg-gold text-on-ink' : 'bg-beige text-ink-soft'
                  }`}
                >
                  {done ? <CheckIcon className="h-3 w-3" /> : i + 1}
                </span>
                <span
                  className={`hidden truncate sm:inline ${active ? 'font-medium text-ink' : reachable ? 'text-ink-soft group-hover:text-ink' : 'text-muted'}`}
                >
                  {t(`listingForm.steps.${key}`)}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function ReviewBlock({ title, onEdit, rows }) {
  const { t } = useTranslation();
  return (
    <section className="rounded-2xl border border-beige">
      <div className="flex items-center justify-between gap-3 border-b border-beige px-5 py-3">
        <h3 className="font-sans text-sm font-medium text-muted">{title}</h3>
        <button type="button" onClick={onEdit} className="link-underline text-sm text-ink-soft hover:text-ink">
          {t('listingForm.review.edit')}
        </button>
      </div>
      <dl className="divide-y divide-beige/70">
        {rows.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[minmax(7rem,38%)_1fr] gap-4 px-5 py-3 text-sm">
            <dt className="text-muted">{label}</dt>
            <dd className="min-w-0 break-words text-ink">{value || '—'}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* --------------------------------------------------------------- page */

/**
 * role 'admin': editing a listing the admin owns (an imported one). The
 * database keeps its status then, and a listing that came without photos
 * may be saved without them.
 */
export default function PropertyForm({ role = 'seller' }) {
  const { id: editId } = useParams();
  const isEdit = Boolean(editId);
  const isAdmin = role === 'admin';
  const listUrl = `/${role}/properties`;
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [original, setOriginal] = useState(isEdit ? undefined : null); // undefined = loading
  const [loadFailed, setLoadFailed] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [photos, setPhotos] = useState([]);
  const [step, setStep] = useState(0);
  const [maxReached, setMaxReached] = useState(isEdit ? STEPS.length - 1 : 0);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(null);
  const [submitError, setSubmitError] = useState('');
  const createdId = useRef(null);
  const topRef = useRef(null);
  const rules = { photosOptional: isAdmin && original?.images?.length === 0 };

  useEffect(() => {
    if (!isEdit) return;
    let alive = true;
    fetchMyProperty(user.id, editId)
      .then((p) => {
        if (!alive) return;
        setOriginal(p);
        if (p) {
          setForm(fromRow(p));
          setPhotos(p.images.map(photoFromImage));
        }
      })
      .catch(() => alive && setLoadFailed(true));
    return () => {
      alive = false;
    };
  }, [isEdit, editId, user.id]);

  const set = (field) => (value) => {
    setForm((f) => ({ ...f, [field]: value }));
    if (errors[field]) setErrors((er) => ({ ...er, [field]: null }));
  };
  const input = (field) => (e) => set(field)(e.target.value);
  const setPlace = (latitude, longitude) => {
    setForm((f) => ({ ...f, latitude, longitude }));
    setErrors((er) => ({ ...er, latitude: null, longitude: null }));
  };
  const err = (field) => (errors[field] ? t(errors[field]) : '');

  const scrollTop = () => topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const goTo = (target) => {
    // Moving forward checks every step in between.
    for (let s = step; s < target; s += 1) {
      const found = validateStep(s, form, photos, rules);
      if (Object.keys(found).length) {
        setErrors(found);
        setStep(s);
        toast.show(t('listingForm.toast.fix'));
        return;
      }
    }
    setErrors({});
    setStep(target);
    setMaxReached((m) => Math.max(m, target));
    scrollTop();
  };

  const submit = async () => {
    for (let s = 0; s < 4; s += 1) {
      const found = validateStep(s, form, photos, rules);
      if (Object.keys(found).length) {
        setErrors(found);
        setStep(s);
        toast.show(t('listingForm.toast.fix'));
        return;
      }
    }
    setSaving(true);
    setSubmitError('');
    try {
      const saved = await saveProperty({
        userId: user.id,
        propertyId: editId ?? createdId.current,
        form,
        photos,
        originalImages: original?.images ?? [],
        onProgress: (done, total) => setProgress(total ? { done, total } : null),
      });
      if (saved.placeLost) toast.show(t('map.placeLost'), { duration: 8000 });
      if (isAdmin) {
        toast.show(t('listingForm.toast.saved'));
        navigate(`${listUrl}?tab=${saved.status}`);
      } else if (saved.status === 'pending') {
        toast.show(t('listingForm.toast.submitted'));
        navigate('/seller/properties?status=pending');
      } else {
        toast.show(t('listingForm.toast.saved'));
        navigate('/seller/properties');
      }
    } catch (e) {
      if (e?.propertyId) createdId.current = e.propertyId;
      setPhotos((list) => [...list]); // keep photos that already uploaded
      setSubmitError(t('listingForm.toast.error'));
      toast.show(t('listingForm.toast.error'));
    } finally {
      setSaving(false);
      setProgress(null);
    }
  };

  const reviewRows = useMemo(
    () => ({
      basic: [
        [t('listingForm.fields.title'), form.title],
        [t('listingForm.fields.listing'), t(`property.listing.${form.listing_type}`)],
        [t('listingForm.fields.type'), t(`property.types.${form.property_type}`)],
        [t('listingForm.fields.description'), form.description && <span className="line-clamp-4 whitespace-pre-line">{form.description}</span>],
      ],
      location: [
        [t('listingForm.fields.price'), form.price && formatPrice(form.price, form.listing_type, t)],
        [t('listingForm.fields.city'), form.city],
        [t('listingForm.fields.district'), form.district],
        [t('listingForm.fields.address'), form.address],
        [t('listingForm.place.review'), t(form.latitude === '' ? 'listingForm.place.empty' : 'listingForm.place.marked')],
      ],
      details: [
        [t('listingForm.fields.bedrooms'), form.bedrooms],
        [t('listingForm.fields.area'), form.area_m2 && t('property.area', { value: formatArea(form.area_m2) })],
        [
          t('listingForm.fields.floor'),
          [form.floor, form.total_floors].some((v) => v !== '') ? `${form.floor || '—'} / ${form.total_floors || '—'}` : '',
        ],
        [t('listingForm.fields.condition'), form.condition && t(`property.condition.${form.condition}`)],
        [t('listingForm.fields.amenities'), form.amenities.map((a) => t(`amenities.${a}`)).join(', ')],
        [t('listingForm.fields.tour'), form.has_3d_tour ? t('listingForm.yes') : t('listingForm.no')],
      ],
    }),
    [form, t]
  );

  const backLabel = isAdmin ? t('admin.properties.title') : t('listingForm.backToList');

  if (loadFailed) {
    return (
      <Page>
        <EmptyState icon={ListIcon} title={t('dashboard.loadError')} action={<Link to={listUrl} className="btn btn-outline">{backLabel}</Link>} />
      </Page>
    );
  }
  if (original === undefined) return <Spinner fullPage />;
  if (isEdit && original === null) {
    return (
      <Page>
        <EmptyState
          icon={ListIcon}
          title={t('listingForm.notFound')}
          action={
            <Link to={listUrl} className="btn btn-outline">
              {backLabel}
            </Link>
          }
        />
      </Page>
    );
  }

  return (
    <Page className="space-y-8">
      <div ref={topRef} className="scroll-mt-28" />
      <PageHeader
        eyebrow={isEdit ? t('listingForm.editEyebrow') : t('roles.seller')}
        title={isEdit ? t('listingForm.editTitle') : t('listingForm.newTitle')}
        subtitle={isEdit ? original.title : t('listingForm.newSubtitle')}
        action={isEdit && <StatusBadge status={displayStatus(original)} />}
      />

      {isEdit && original.status === 'rejected' && original.rejection_reason && (
        <div className="rounded-2xl border border-[#e7c3bd] bg-[#fbf1ef] px-5 py-4 text-sm text-[#8f3a30]">
          <p className="text-xs font-medium">{t('seller.rejectionReason')}</p>
          <p className="mt-1 leading-relaxed whitespace-pre-line">{original.rejection_reason}</p>
        </div>
      )}

      <Stepper step={step} maxReached={maxReached} onGo={goTo} />

      <div className="card-lux p-6 sm:p-8">
        <p className="eyebrow">{t('listingForm.stepOf', { n: step + 1, total: STEPS.length })}</p>
        <h2 className="mt-2 text-2xl sm:text-3xl">{t(`listingForm.steps.${STEPS[step]}`)}</h2>
        <p className="mt-2 text-sm text-ink-soft">{t(`listingForm.stepHints.${isAdmin && step === 4 ? 'reviewAdmin' : STEPS[step]}`)}</p>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.3, ease: EASE_LUX }}
            className="mt-8 space-y-6"
          >
            {step === 0 && (
              <>
                <TextField
                  label={t('listingForm.fields.title')}
                  placeholder={t('listingForm.placeholders.title')}
                  value={form.title}
                  onChange={input('title')}
                  maxLength={200}
                  error={err('title')}
                />
                <div className="grid gap-6 sm:grid-cols-2">
                  <Choice
                    label={t('listingForm.fields.listing')}
                    options={LISTING_TYPES}
                    value={form.listing_type}
                    onChange={set('listing_type')}
                    render={(v) => t(`property.listing.${v}`)}
                    error={err('listing_type')}
                  />
                  <Choice
                    label={t('listingForm.fields.type')}
                    options={PROPERTY_TYPES}
                    value={form.property_type}
                    onChange={set('property_type')}
                    render={(v) => t(`property.types.${v}`)}
                    error={err('property_type')}
                  />
                </div>
                <TextArea
                  label={t('listingForm.fields.description')}
                  placeholder={t('listingForm.placeholders.description')}
                  value={form.description}
                  onChange={input('description')}
                  error={err('description')}
                  hint={`${form.description.length} / 5000`}
                />
              </>
            )}

            {step === 1 && (
              <>
                <TextField
                  label={form.listing_type === 'rent' ? t('listingForm.fields.priceRent') : t('listingForm.fields.price')}
                  type="number"
                  inputMode="decimal"
                  min="0"
                  placeholder="125000"
                  value={form.price}
                  onChange={input('price')}
                  error={err('price')}
                />
                <div className="grid gap-6 sm:grid-cols-2">
                  <div>
                    <TextField
                      label={t('listingForm.fields.city')}
                      list="dh-cities"
                      placeholder="Toshkent"
                      value={form.city}
                      onChange={input('city')}
                      error={err('city')}
                    />
                    <datalist id="dh-cities">
                      {CITIES.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </div>
                  <TextField
                    label={t('listingForm.fields.district')}
                    placeholder="Yunusobod"
                    value={form.district}
                    onChange={input('district')}
                    error={err('district')}
                  />
                </div>
                <TextField
                  label={t('listingForm.fields.address')}
                  placeholder={t('listingForm.placeholders.address')}
                  value={form.address}
                  onChange={input('address')}
                  error={err('address')}
                />
                <PlaceField form={form} onChange={setPlace} error={err('latitude') || err('longitude')} />
              </>
            )}

            {step === 2 && (
              <>
                <div className="grid gap-6 sm:grid-cols-2">
                  <TextField
                    label={t('listingForm.fields.bedrooms')}
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={form.bedrooms}
                    onChange={input('bedrooms')}
                    error={err('bedrooms')}
                  />
                  <TextField
                    label={t('listingForm.fields.areaM2')}
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.1"
                    value={form.area_m2}
                    onChange={input('area_m2')}
                    error={err('area_m2')}
                  />
                  <TextField
                    label={t('listingForm.fields.floor')}
                    type="number"
                    inputMode="numeric"
                    value={form.floor}
                    onChange={input('floor')}
                    error={err('floor')}
                  />
                  <TextField
                    label={t('listingForm.fields.totalFloors')}
                    type="number"
                    inputMode="numeric"
                    min="1"
                    value={form.total_floors}
                    onChange={input('total_floors')}
                    error={err('total_floors')}
                  />
                </div>
                <Choice
                  label={t('listingForm.fields.condition')}
                  options={CONDITIONS}
                  value={form.condition}
                  onChange={set('condition')}
                  render={(v) => t(`property.condition.${v}`)}
                  error={err('condition')}
                />
                <fieldset>
                  <legend className="mb-2 block text-sm font-medium text-ink-soft">
                    {t('listingForm.fields.amenities')}
                    <span className="ml-2 text-xs font-normal text-muted">{form.amenities.length}</span>
                  </legend>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {AMENITIES.map((code) => {
                      const Icon = AMENITY_ICONS[code];
                      const on = form.amenities.includes(code);
                      return (
                        <button
                          key={code}
                          type="button"
                          aria-pressed={on}
                          onClick={() =>
                            set('amenities')(on ? form.amenities.filter((a) => a !== code) : [...form.amenities, code])
                          }
                          className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-3 text-left text-sm transition-colors duration-300 ${
                            on ? 'border-ink bg-ink text-on-ink' : 'border-beige bg-surface text-ink-soft hover:border-ink/40 hover:text-ink'
                          }`}
                        >
                          <Icon className={`h-[1.1rem] w-[1.1rem] shrink-0 ${on ? 'text-gold' : 'text-gold-dark'}`} />
                          <span className="truncate">{t(`amenities.${code}`)}</span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
                <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-beige bg-surface px-4 py-3.5 text-sm">
                  <input
                    type="checkbox"
                    checked={form.has_3d_tour}
                    onChange={(e) => set('has_3d_tour')(e.target.checked)}
                    className="h-4 w-4 accent-ink"
                  />
                  {t('listingForm.fields.tour')}
                </label>
              </>
            )}

            {step === 3 && <PhotoUploader photos={photos} onChange={setPhotos} error={err('photos')} />}

            {step === 4 && (
              <div className="space-y-5">
                <section className="rounded-2xl border border-beige">
                  <div className="flex items-center justify-between gap-3 border-b border-beige px-5 py-3">
                    <h3 className="font-sans text-sm font-medium text-muted">
                      {t('listingForm.steps.photos')} · {photos.length}
                    </h3>
                    <button type="button" onClick={() => goTo(3)} className="link-underline text-sm text-ink-soft hover:text-ink">
                      {t('listingForm.review.edit')}
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2 p-4 sm:grid-cols-5">
                    {photos.map((p, i) => (
                      <img
                        key={p.key}
                        src={p.kind === 'existing' ? sized(p.preview, 300) : p.preview}
                        alt={t('listingForm.photos.alt', { n: i + 1 })}
                        className={`aspect-[4/3] w-full rounded-lg object-cover ${i === 0 ? 'ring-2 ring-gold' : ''}`}
                      />
                    ))}
                  </div>
                </section>
                <ReviewBlock title={t('listingForm.steps.basic')} onEdit={() => goTo(0)} rows={reviewRows.basic} />
                <ReviewBlock title={t('listingForm.steps.location')} onEdit={() => goTo(1)} rows={reviewRows.location} />
                <ReviewBlock title={t('listingForm.steps.details')} onEdit={() => goTo(2)} rows={reviewRows.details} />
                <p className="rounded-xl bg-[#f6efe0] px-4 py-3 text-sm leading-relaxed text-[#5e4d28]">
                  {isAdmin
                    ? t('listingForm.review.admin')
                    : isEdit && original.status === 'approved'
                      ? t('listingForm.review.reapproval')
                      : t('listingForm.review.moderation')}
                </p>
                <Alert>{submitError}</Alert>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="mt-10 flex flex-col-reverse gap-3 border-t border-beige pt-6 sm:flex-row sm:items-center sm:justify-between">
          {step > 0 ? (
            <button type="button" onClick={() => goTo(step - 1)} disabled={saving} className="btn btn-ghost">
              <ChevronLeftIcon className="h-4 w-4" />
              {t('listingForm.back')}
            </button>
          ) : (
            <Link to={listUrl} className="btn btn-ghost">
              {t('common.cancel')}
            </Link>
          )}
          {step < STEPS.length - 1 ? (
            <button type="button" onClick={() => goTo(step + 1)} className="btn btn-primary">
              {t('listingForm.next')}
              <ArrowRightIcon className="h-4 w-4" />
            </button>
          ) : (
            <button type="button" onClick={submit} disabled={saving} className="btn btn-gold min-w-56">
              {saving ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  {progress ? t('listingForm.uploading', progress) : t('common.loading')}
                </>
              ) : isAdmin ? (
                t('listingForm.submitAdmin')
              ) : isEdit ? (
                t('listingForm.submitEdit')
              ) : (
                t('listingForm.submit')
              )}
            </button>
          )}
        </div>
      </div>
    </Page>
  );
}
