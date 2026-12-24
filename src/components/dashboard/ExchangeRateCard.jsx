import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, SubmitButton, TextField } from '../ui/FormControls';
import { useToast } from '../ui/Toast';
import { fetchExchangeRate, RATE_MAX, RATE_MIN, saveExchangeRate, tashkentToday } from '../../lib/exchangeRate';
import { formatDay, formatRate } from '../../utils/format';

/** "12 650,50" → 12650.5; NaN when it is not a number. */
const parseRate = (text) => (/^\d+([.,]\d{1,2})?$/.test(text.replace(/\s/g, '')) ? Number(text.replace(/\s/g, '').replace(',', '.')) : NaN);

/** Admin → overview: the one USD rate of the site, used by the furnishing estimate. */
export default function ExchangeRateCard() {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage;
  const toast = useToast();
  const [state, setState] = useState({ status: 'loading', rate: null }); // loading | ready | missing | error
  const [value, setValue] = useState('');
  const [date, setDate] = useState(tashkentToday);
  const [errors, setErrors] = useState({});
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    fetchExchangeRate()
      .then(({ ready, rate }) => setState({ status: ready ? 'ready' : 'missing', rate }))
      .catch(() => setState({ status: 'error', rate: null }));
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const { status, rate } = state;

  const submit = async (e) => {
    e.preventDefault();
    const usd_uzs = parseRate(value);
    const found = {};
    if (!(usd_uzs >= RATE_MIN && usd_uzs <= RATE_MAX)) found.value = t('admin.rate.errors.value', { min: formatRate(RATE_MIN, lng), max: formatRate(RATE_MAX, lng) });
    if (!date || date > tashkentToday()) found.date = t('admin.rate.errors.date');
    setErrors(found);
    setFailed(false);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      setState({ status: 'ready', rate: await saveExchangeRate({ usd_uzs, rate_date: date }) });
      setValue('');
      toast.show(t('admin.rate.saved'));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card-lux p-6">
      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr] lg:gap-10">
        <div>
          <h2 className="text-xl sm:text-2xl">{t('admin.rate.title')}</h2>
          {status === 'loading' ? (
            <div className="mt-4 h-8 w-48 animate-pulse rounded bg-beige/70" aria-hidden />
          ) : (
            rate && (
              <p className="mt-4 text-ink">
                <span className="block text-lg font-medium tabular-nums">{t('admin.rate.current', { rate: formatRate(rate.usd_uzs, lng) })}</span>
                <span className="mt-0.5 block text-sm text-muted">{formatDay(rate.rate_date, lng)}</span>
              </p>
            )
          )}
          <p className="mt-3 text-sm leading-relaxed text-ink-soft">{t(status === 'ready' && !rate ? 'admin.rate.unset' : 'admin.rate.text')}</p>
        </div>
        {status === 'missing' ? (
          <Alert type="info">{t('admin.rate.missing')}</Alert>
        ) : status === 'error' ? (
          <div className="flex flex-col items-start gap-4">
            <p className="text-sm text-ink-soft">{t('dashboard.loadError')}</p>
            <button type="button" onClick={load} className="btn btn-outline">
              {t('catalog.retry')}
            </button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-4">
            <div className="grid items-start gap-4 sm:grid-cols-2">
              <TextField
                label={t('admin.rate.value')}
                inputMode="decimal"
                autoComplete="off"
                maxLength={12}
                value={value}
                onChange={(e) => {
                  setValue(e.target.value.replace(/[^\d.,\s]/g, ''));
                  setErrors((x) => ({ ...x, value: null }));
                }}
                error={errors.value}
              />
              <TextField
                label={t('admin.rate.date')}
                type="date"
                max={tashkentToday()}
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setErrors((x) => ({ ...x, date: null }));
                }}
                error={errors.date}
              />
            </div>
            <Alert>{failed && t('admin.rate.errors.save')}</Alert>
            <SubmitButton loading={busy} className="sm:w-auto!">
              {t('admin.rate.save')}
            </SubmitButton>
          </form>
        )}
      </div>
    </section>
  );
}
