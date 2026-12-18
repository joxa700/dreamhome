import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatUsd } from '../../utils/format';

/*
 * Annuity mortgage: equal monthly payments.
 *   M = L · r / (1 − (1 + r)^−n),  r = annual% / 12 / 100,  n = years · 12
 * The rate is always typed in by the visitor — no bank rates are built in.
 */

const digits = (v) => String(v ?? '').replace(/\D/g, '');
const decimal = (v) => {
  const s = String(v ?? '').replace(',', '.').replace(/[^\d.]/g, '');
  const [int, ...rest] = s.split('.');
  return rest.length ? `${int}.${rest.join('').slice(0, 2)}` : int;
};
const groupThousands = (v) => (v ? Number(v).toLocaleString('en-US') : '');

export function computeMortgage({ price, downPct, rate, years }) {
  const p = Number(price);
  const down = (p * Math.min(Math.max(Number(downPct) || 0, 0), 100)) / 100;
  const loan = p - down;
  const n = Math.round(Number(years) * 12);
  const r = Number(rate) / 12 / 100;
  if (!(p > 0) || !(n > 0) || rate === '' || !(Number(rate) >= 0)) return null;
  const monthly = loan <= 0 ? 0 : r === 0 ? loan / n : (loan * r) / (1 - (1 + r) ** -n);
  const paidOnLoan = monthly * n;
  return { down, loan, monthly, interest: Math.max(paidOnLoan - loan, 0), total: down + paidOnLoan };
}

function Field({ id, label, suffix, children, below }) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-ink-soft">
        {label}
      </label>
      <div className="relative">
        {children}
        {suffix && (
          <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm text-muted">{suffix}</span>
        )}
      </div>
      {below}
    </div>
  );
}

function Range({ value, min, max, step = 1, onChange, label }) {
  return (
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={Number(value) || 0}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      className="range-lux mt-4 w-full"
      style={{ '--fill': `${((Math.min(Math.max(Number(value) || 0, min), max) - min) / (max - min)) * 100}%` }}
    />
  );
}

export default function MortgageCalculator({ initialPrice }) {
  const { t } = useTranslation();
  const ids = { price: useId(), down: useId(), rate: useId(), years: useId() };
  const [price, setPrice] = useState(() => digits(initialPrice) || '100000');
  const [downPct, setDownPct] = useState('30');
  const [rate, setRate] = useState('');
  const [years, setYears] = useState('15');

  const result = useMemo(() => computeMortgage({ price, downPct, rate, years }), [price, downPct, rate, years]);
  const parts = result
    ? [
        { key: 'down', value: result.down, color: '#d8ccb7' },
        { key: 'loan', value: result.loan, color: '#a87d2c' },
        { key: 'interest', value: result.interest, color: '#6aa3cf' },
      ]
    : [];
  const whole = parts.reduce((a, p) => a + p.value, 0) || 1;

  return (
    <section id="mortgage" className="container-lux scroll-mt-24 py-20 sm:py-28">
      <div className="max-w-2xl">
        <p className="eyebrow">{t('about.mortgage.eyebrow')}</p>
        <h2 className="mt-3 text-3xl sm:text-5xl">{t('about.mortgage.title')}</h2>
        <p className="mt-5 leading-relaxed text-ink-soft">{t('about.mortgage.text')}</p>
      </div>

      <div className="mt-12 grid gap-6 lg:mt-16 lg:grid-cols-[1fr_1.1fr] lg:gap-8">
        <form className="card-lux space-y-7 p-6 sm:p-8" onSubmit={(e) => e.preventDefault()}>
          <Field id={ids.price} label={t('about.mortgage.price')} suffix="USD">
            <input
              id={ids.price}
              inputMode="numeric"
              autoComplete="off"
              className="input-lux pr-16 tabular-nums"
              value={groupThousands(price)}
              onChange={(e) => setPrice(digits(e.target.value).slice(0, 10))}
            />
          </Field>

          <Field
            id={ids.down}
            label={t('about.mortgage.down')}
            suffix="%"
            below={<Range value={downPct} min={0} max={90} onChange={setDownPct} label={t('about.mortgage.down')} />}
          >
            <input
              id={ids.down}
              inputMode="decimal"
              autoComplete="off"
              className="input-lux pr-12 tabular-nums"
              value={downPct}
              onChange={(e) => setDownPct(String(Math.min(Number(decimal(e.target.value)) || 0, 100)))}
            />
          </Field>

          <Field
            id={ids.rate}
            label={t('about.mortgage.rate')}
            suffix="%"
            below={<p className="mt-2 text-xs text-muted">{t('about.mortgage.rateHint')}</p>}
          >
            <input
              id={ids.rate}
              inputMode="decimal"
              autoComplete="off"
              placeholder={t('about.mortgage.ratePlaceholder')}
              className="input-lux pr-12 tabular-nums"
              value={rate}
              onChange={(e) => setRate(decimal(e.target.value).slice(0, 6))}
            />
          </Field>

          <Field
            id={ids.years}
            label={t('about.mortgage.years')}
            suffix={t('about.mortgage.yearsSuffix')}
            below={<Range value={years} min={1} max={30} onChange={setYears} label={t('about.mortgage.years')} />}
          >
            <input
              id={ids.years}
              inputMode="numeric"
              autoComplete="off"
              className="input-lux pr-16 tabular-nums"
              value={years}
              onChange={(e) => setYears(String(Math.min(Number(digits(e.target.value)) || 0, 40) || ''))}
            />
          </Field>
        </form>

        <div className="flex flex-col rounded-[1.25rem] bg-band p-6 text-white sm:p-8" aria-live="polite">
          <p className="text-sm text-white/60">{t('about.mortgage.monthly')}</p>
          <p className="mt-2 font-serif text-5xl tabular-nums sm:text-6xl">
            {result ? formatUsd(result.monthly) : '—'}
          </p>
          {!result && <p className="mt-3 text-sm text-white/60">{t('about.mortgage.enterRate')}</p>}

          <dl className="mt-8 grid grid-cols-2 gap-6 border-t border-white/15 pt-6">
            <div>
              <dt className="text-sm text-white/60">{t('about.mortgage.total')}</dt>
              <dd className="mt-1 text-xl tabular-nums sm:text-2xl">{result ? formatUsd(result.total) : '—'}</dd>
            </div>
            <div>
              <dt className="text-sm text-white/60">{t('about.mortgage.overpay')}</dt>
              <dd className="mt-1 text-xl tabular-nums sm:text-2xl">{result ? formatUsd(result.interest) : '—'}</dd>
            </div>
          </dl>

          <div className="mt-auto pt-10">
            <div
              className="flex h-3 overflow-hidden rounded-full bg-white/10"
              role="img"
              aria-label={t('about.mortgage.chartAria')}
            >
              {parts.map((p) => (
                <div
                  key={p.key}
                  className="h-full transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ width: `${(p.value / whole) * 100}%`, backgroundColor: p.color }}
                />
              ))}
            </div>
            <ul className="mt-4 grid gap-2 text-sm sm:grid-cols-3">
              {[
                ['down', '#d8ccb7'],
                ['loan', '#a87d2c'],
                ['interest', '#6aa3cf'],
              ].map(([key, color]) => {
                const part = parts.find((p) => p.key === key);
                return (
                  <li key={key} className="flex items-center justify-between gap-2 sm:block">
                    <span className="flex items-center gap-2 text-white/70">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
                      {t(`about.mortgage.parts.${key}`)}
                    </span>
                    <span className="tabular-nums sm:mt-1 sm:block sm:pl-[1.125rem]">
                      {part ? formatUsd(part.value) : '—'}
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-6 text-xs leading-relaxed text-white/50">{t('about.mortgage.disclaimer')}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
