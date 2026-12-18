import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BEDROOM_OPTIONS, CONDITIONS, LISTING_TYPES, PROPERTY_TYPES } from '../../utils/propertyFilters';

/** Number input that reports its value after the user stops typing (or on blur / Enter). */
function DebouncedNumber({ value, onCommit, placeholder, label }) {
  const [draft, setDraft] = useState(value);
  const timer = useRef(null);

  useEffect(() => setDraft(value), [value]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const commit = (v) => {
    clearTimeout(timer.current);
    if (v !== value) onCommit(v);
  };

  return (
    <input
      type="number"
      inputMode="numeric"
      min="0"
      aria-label={label}
      placeholder={placeholder}
      value={draft}
      onChange={(e) => {
        const v = e.target.value;
        setDraft(v);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => commit(v), 650);
      }}
      onBlur={() => commit(draft)}
      onKeyDown={(e) => e.key === 'Enter' && commit(draft)}
      className="input-lux py-2.5 text-sm"
    />
  );
}

function Section({ title, children }) {
  return (
    // Border and padding sit on a wrapper: a <legend> is drawn on the fieldset's
    // top border, which would push the label away from its own controls.
    <div className="border-b border-beige py-5 first:pt-0 last:border-0">
      <fieldset>
        <legend className="mb-3 text-xs font-medium text-muted">{title}</legend>
        {children}
      </fieldset>
    </div>
  );
}

function Chips({ options, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const active = value === o.value;
        return (
          <button
            key={o.value || 'any'}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={`rounded-full border px-3.5 py-1.5 text-sm transition-colors duration-300 ${
              active ? 'border-ink bg-ink text-on-ink' : 'border-beige-dark bg-surface text-ink-soft hover:border-ink/50'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Controlled by the URL filters. `onChange(patch)` merges into the URL.
 * `locations` comes from fetchLocations().
 */
export default function FiltersPanel({ filters, onChange, onReset, locations, activeCount }) {
  const { t } = useTranslation();
  const cityId = useId();
  const districtId = useId();
  const conditionId = useId();

  const districts = locations.find((l) => l.city === filters.city)?.districts ?? [];

  return (
    <div>
      <div className="mb-5 flex items-center justify-between">
        <h2 className="text-xl">{t('catalog.filters.title')}</h2>
        {activeCount > 0 && (
          <button
            type="button"
            onClick={onReset}
            className="text-sm text-ink-soft underline-offset-4 transition-colors hover:text-ink hover:underline"
          >
            {t('catalog.filters.reset')} ({activeCount})
          </button>
        )}
      </div>

      <Section title={t('catalog.filters.location')}>
        <div className="space-y-3">
          <label htmlFor={cityId} className="sr-only">
            {t('catalog.filters.city')}
          </label>
          <select
            id={cityId}
            value={filters.city}
            onChange={(e) => onChange({ city: e.target.value, district: '' })}
            className="input-lux py-2.5 text-sm"
          >
            <option value="">{t('catalog.filters.anyCity')}</option>
            {locations.map((l) => (
              <option key={l.city} value={l.city}>
                {l.city} ({l.count})
              </option>
            ))}
          </select>
          <label htmlFor={districtId} className="sr-only">
            {t('catalog.filters.district')}
          </label>
          <select
            id={districtId}
            value={filters.district}
            disabled={!filters.city || districts.length === 0}
            onChange={(e) => onChange({ district: e.target.value })}
            className="input-lux py-2.5 text-sm disabled:opacity-50"
          >
            <option value="">{t('catalog.filters.anyDistrict')}</option>
            {districts.map((d) => (
              <option key={d.district} value={d.district}>
                {d.district} ({d.count})
              </option>
            ))}
          </select>
        </div>
      </Section>

      <Section title={t('catalog.filters.listing')}>
        <Chips
          value={filters.listing}
          onChange={(listing) => onChange({ listing })}
          options={[
            { value: '', label: t('catalog.filters.all') },
            ...LISTING_TYPES.map((v) => ({ value: v, label: t(`property.listing.${v}`) })),
          ]}
        />
      </Section>

      <Section title={t('catalog.filters.type')}>
        <Chips
          value={filters.type}
          onChange={(type) => onChange({ type })}
          options={[
            { value: '', label: t('catalog.filters.all') },
            ...PROPERTY_TYPES.map((v) => ({ value: v, label: t(`property.types.${v}`) })),
          ]}
        />
      </Section>

      <Section title={t('catalog.filters.price')}>
        <div className="grid grid-cols-2 gap-3">
          <DebouncedNumber
            label={t('catalog.filters.min')}
            placeholder={t('catalog.filters.min')}
            value={filters.minPrice}
            onCommit={(minPrice) => onChange({ minPrice })}
          />
          <DebouncedNumber
            label={t('catalog.filters.max')}
            placeholder={t('catalog.filters.max')}
            value={filters.maxPrice}
            onCommit={(maxPrice) => onChange({ maxPrice })}
          />
        </div>
      </Section>

      <Section title={t('catalog.filters.bedrooms')}>
        <Chips
          value={filters.beds}
          onChange={(beds) => onChange({ beds })}
          options={[
            { value: '', label: t('catalog.filters.any') },
            ...BEDROOM_OPTIONS.map((n) => ({ value: String(n), label: `${n}+` })),
          ]}
        />
      </Section>

      <Section title={t('catalog.filters.area')}>
        <div className="grid grid-cols-2 gap-3">
          <DebouncedNumber
            label={t('catalog.filters.min')}
            placeholder={t('catalog.filters.min')}
            value={filters.minArea}
            onCommit={(minArea) => onChange({ minArea })}
          />
          <DebouncedNumber
            label={t('catalog.filters.max')}
            placeholder={t('catalog.filters.max')}
            value={filters.maxArea}
            onCommit={(maxArea) => onChange({ maxArea })}
          />
        </div>
      </Section>

      <Section title={t('catalog.filters.condition')}>
        <label htmlFor={conditionId} className="sr-only">
          {t('catalog.filters.condition')}
        </label>
        <select
          id={conditionId}
          value={filters.condition}
          onChange={(e) => onChange({ condition: e.target.value })}
          className="input-lux py-2.5 text-sm"
        >
          <option value="">{t('catalog.filters.any')}</option>
          {CONDITIONS.map((c) => (
            <option key={c} value={c}>
              {t(`property.condition.${c}`)}
            </option>
          ))}
        </select>
      </Section>
    </div>
  );
}
