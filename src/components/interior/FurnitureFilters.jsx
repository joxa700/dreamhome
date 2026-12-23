import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { COLOR_FAMILIES } from '../../utils/furnitureFilters';
import { groupDigits } from '../../utils/format';

/* Category, price, colour and material: the catalogue's sidebar and the showroom's search panel. */

function Section({ title, children }) {
  return (
    <div className="border-b border-beige py-5 first:pt-0 last:border-0 last:pb-0">
      <fieldset>
        <legend className="mb-3 text-xs font-medium text-muted">{title}</legend>
        {children}
      </fieldset>
    </div>
  );
}

const chip = (on) =>
  `inline-flex min-h-9 items-center gap-2 rounded-full border px-3.5 text-sm transition-colors duration-300 ${
    on ? 'border-ink bg-ink text-on-ink' : 'border-beige-dark bg-surface text-ink-soft hover:border-ink/50'
  }`;

/** So'm with thin groups; reports the digits once typing stops (or on blur / Enter). */
function PriceInput({ value, onCommit, label }) {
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
      type="text"
      inputMode="numeric"
      autoComplete="off"
      aria-label={label}
      placeholder={label}
      value={draft ? groupDigits(draft) : ''}
      onChange={(e) => {
        const v = e.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 10);
        setDraft(v);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => commit(v), 600);
      }}
      onBlur={() => commit(draft)}
      onKeyDown={(e) => e.key === 'Enter' && commit(draft)}
      className="input-lux px-3 py-2.5 text-sm tabular-nums"
    />
  );
}

/** `options`: furnitureOptions(products). `onChange(patch)`. */
export default function FurnitureFilters({ filters, options, onChange }) {
  const { t } = useTranslation();
  const toggle = (key, v) => onChange({ [key]: filters[key].includes(v) ? filters[key].filter((x) => x !== v) : [...filters[key], v] });

  return (
    <div>
      {options.categories.length > 0 && (
        <Section title={t('interior.catalog.category')}>
          <div className="flex flex-wrap gap-2">
            {['', ...options.categories].map((c) => (
              <button key={c || 'all'} type="button" aria-pressed={filters.category === c} onClick={() => onChange({ category: c })} className={chip(filters.category === c)}>
                {t(c ? `interior.categories.${c}` : 'interior.catalog.all')}
              </button>
            ))}
          </div>
        </Section>
      )}
      <Section title={t('interior.catalog.price')}>
        <div className="grid grid-cols-2 gap-3">
          <PriceInput label={t('interior.catalog.from')} value={filters.minPrice} onCommit={(minPrice) => onChange({ minPrice })} />
          <PriceInput label={t('interior.catalog.to')} value={filters.maxPrice} onCommit={(maxPrice) => onChange({ maxPrice })} />
        </div>
      </Section>
      {options.colors.length > 0 && (
        <Section title={t('interior.catalog.color')}>
          <div className="flex flex-wrap gap-2">
            {options.colors.map((c) => (
              <button key={c} type="button" aria-pressed={filters.color.includes(c)} onClick={() => toggle('color', c)} className={chip(filters.color.includes(c))}>
                <span className="h-3.5 w-3.5 rounded-full border border-black/15 ring-1 ring-white/20" style={{ backgroundColor: COLOR_FAMILIES[c] }} aria-hidden />
                {t(`interior.colors.${c}`)}
              </button>
            ))}
          </div>
        </Section>
      )}
      {options.materials.length > 0 && (
        <Section title={t('interior.catalog.material')}>
          <div className="flex flex-wrap gap-2">
            {options.materials.map((m) => (
              <button key={m} type="button" aria-pressed={filters.material.includes(m)} onClick={() => toggle('material', m)} className={chip(filters.material.includes(m))}>
                {t(`interior.materials.${m}`, { defaultValue: m })}
              </button>
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}
