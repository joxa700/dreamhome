import { useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SearchIcon } from '../ui/Icons';
import { BEDROOM_OPTIONS, EMPTY_FILTERS, LISTING_TYPES, PROPERTY_TYPES, toSearchParams } from '../../utils/propertyFilters';

const SEP = '|';

function Field({ label, htmlFor, children, className = '' }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-[0.68rem] font-medium tracking-[0.18em] text-muted uppercase">
        {label}
      </label>
      {children}
    </div>
  );
}

const control =
  'w-full rounded-xl border border-beige-dark bg-white px-3.5 py-3 text-sm text-ink transition-colors focus:border-gold focus:outline-none focus:ring-4 focus:ring-gold/15';

/** Hero search → /properties?<filters> */
export default function SearchPanel({ locations }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const ids = { loc: useId(), type: useId(), min: useId(), max: useId(), beds: useId() };
  const [form, setForm] = useState({ location: '', listing: '', type: '', minPrice: '', maxPrice: '', beds: '' });

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    const [city = '', district = ''] = form.location.split(SEP);
    const params = toSearchParams({ ...EMPTY_FILTERS, ...form, city, district });
    const qs = params.toString();
    navigate(qs ? `/properties?${qs}` : '/properties');
  };

  return (
    <form
      onSubmit={submit}
      className="rounded-3xl border border-white/60 bg-white/95 p-4 shadow-[0_40px_90px_-40px_rgba(31,31,31,0.55)] backdrop-blur-xl sm:p-6"
    >
      {/* Sale / rent */}
      <div role="radiogroup" aria-label={t('search.listing')} className="mb-4 inline-flex rounded-full bg-ivory p-1">
        {['', ...LISTING_TYPES].map((v) => (
          <button
            key={v || 'any'}
            type="button"
            role="radio"
            aria-checked={form.listing === v}
            onClick={() => setForm((f) => ({ ...f, listing: v }))}
            className={`rounded-full px-4 py-1.5 text-sm transition-colors duration-300 ${
              form.listing === v ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink'
            }`}
          >
            {v ? t(`property.listing.${v}`) : t('search.any')}
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_0.8fr_0.8fr_0.8fr_auto] lg:items-end">
        <Field label={t('search.location')} htmlFor={ids.loc} className="sm:col-span-2 lg:col-span-1">
          <select id={ids.loc} value={form.location} onChange={set('location')} className={control}>
            <option value="">{t('search.anyLocation')}</option>
            {locations.map((l) => (
              <optgroup key={l.city} label={l.city}>
                <option value={`${l.city}${SEP}`}>{t('search.allOfCity', { city: l.city })}</option>
                {l.districts.map((d) => (
                  <option key={d.district} value={`${l.city}${SEP}${d.district}`}>
                    {d.district}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </Field>

        <Field label={t('search.type')} htmlFor={ids.type}>
          <select id={ids.type} value={form.type} onChange={set('type')} className={control}>
            <option value="">{t('search.anyType')}</option>
            {PROPERTY_TYPES.map((v) => (
              <option key={v} value={v}>
                {t(`property.types.${v}`)}
              </option>
            ))}
          </select>
        </Field>

        <Field label={t('search.minPrice')} htmlFor={ids.min}>
          <input
            id={ids.min}
            type="number"
            min="0"
            inputMode="numeric"
            placeholder="$"
            value={form.minPrice}
            onChange={set('minPrice')}
            className={control}
          />
        </Field>

        <Field label={t('search.maxPrice')} htmlFor={ids.max}>
          <input
            id={ids.max}
            type="number"
            min="0"
            inputMode="numeric"
            placeholder="$"
            value={form.maxPrice}
            onChange={set('maxPrice')}
            className={control}
          />
        </Field>

        <Field label={t('search.bedrooms')} htmlFor={ids.beds}>
          <select id={ids.beds} value={form.beds} onChange={set('beds')} className={control}>
            <option value="">{t('search.any')}</option>
            {BEDROOM_OPTIONS.map((n) => (
              <option key={n} value={n}>
                {n}+
              </option>
            ))}
          </select>
        </Field>

        <button type="submit" className="btn btn-primary h-[2.95rem] px-7 sm:col-span-2 lg:col-span-1">
          <SearchIcon className="h-4 w-4" />
          {t('search.submit')}
        </button>
      </div>
    </form>
  );
}
