import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { Alert, SubmitButton, TextField } from '../ui/FormControls';
import { CalendarIcon, CheckIcon } from '../ui/Icons';
import { PhoneField, validateUzPhone } from './LeadForm';
import { useToast } from '../ui/Toast';
import { useAuth } from '../../context/AuthContext';
import { EASE_LUX } from '../Page';
import { compactErrors, tError, validateFullName } from '../../utils/validation';
import { leadErrorKey, leadFieldKey, MESSAGE_MAX, phoneDigits, phoneE164 } from '../../lib/leads';
import { sendViewing, TIME_SLOTS, viewingDays } from '../../lib/viewings';
import { formatDate } from '../../utils/format';

const chip = (active) =>
  `min-h-11 shrink-0 rounded-full border px-4 text-sm font-medium transition-colors duration-300 ${
    active ? 'border-ink bg-ink text-on-ink' : 'border-beige bg-surface text-ink-soft hover:border-gold hover:text-ink'
  }`;

/** "Ko'rishga yozilish" — book a viewing of one listing. */
export default function ViewingCard({ propertyId }) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const { profile } = useAuth();
  const commentId = useId();
  const honeypotId = useId();
  const formRef = useRef(null);
  const [days] = useState(viewingDays);

  const [date, setDate] = useState('');
  const [slot, setSlot] = useState('');
  const [name, setName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(phoneE164(profile?.phone) ? phoneDigits(profile.phone) : '');
  const [comment, setComment] = useState('');
  const [website, setWebsite] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(null);

  const clear = (field) => {
    setErrors((e) => ({ ...e, [field]: null }));
    setServerError('');
  };

  const submit = async (e) => {
    e.preventDefault();
    const found = compactErrors({
      date: date ? null : 'viewings.errors.date',
      slot: slot ? null : 'viewings.errors.slot',
      name: validateFullName(name),
      phone: validateUzPhone(phone),
      message: comment.length > MESSAGE_MAX ? 'leads.errors.messageLong' : null,
    });
    setErrors(found);
    setServerError('');
    if (Object.keys(found).length) {
      formRef.current?.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }
    setLoading(true);
    try {
      await sendViewing({
        property_id: propertyId,
        name: name.trim(),
        phone: phoneE164(phone),
        date,
        time_slot: slot,
        message: comment.trim(),
        website,
      });
      setSent({ date, slot });
      toast.show(t('viewings.toast'));
    } catch (err) {
      if (err.fields) {
        setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, code]) => [k, leadFieldKey(code)])));
      }
      setServerError(t(leadErrorKey(err.code)));
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setSent(null);
    setDate('');
    setSlot('');
    setComment('');
  };

  return (
    <section className="card-lux p-6 sm:p-8" aria-labelledby={`${commentId}-title`}>
      <div className="flex items-start gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ivory text-gold-dark">
          <CalendarIcon className="h-5 w-5" />
        </span>
        <div>
          <h2 id={`${commentId}-title`} className="text-2xl sm:text-3xl">
            {t('viewings.title')}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">{t('viewings.subtitle')}</p>
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {sent ? (
          <motion.div
            key="done"
            role="status"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE_LUX }}
            className="flex flex-col items-center py-8 text-center"
          >
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#e9f1ea] text-[#3f6b4a]">
              <CheckIcon className="h-7 w-7" />
            </span>
            <h3 className="mt-6 text-2xl">{t('viewings.success.title')}</h3>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-soft">
              {t('viewings.success.text', {
                date: formatDate(`${sent.date}T00:00:00`, i18n.resolvedLanguage),
                time: sent.slot,
              })}
            </p>
            <button type="button" onClick={reset} className="btn btn-outline mt-8">
              {t('viewings.success.again')}
            </button>
          </motion.div>
        ) : (
          <motion.form
            key="form"
            ref={formRef}
            onSubmit={submit}
            noValidate
            exit={{ opacity: 0, y: -8 }}
            className="relative mt-8 space-y-6"
          >
            <Alert>{serverError}</Alert>

            <div>
              <p className="mb-2 text-sm font-medium text-ink-soft">{t('viewings.date')}</p>
              <div role="radiogroup" aria-label={t('viewings.date')} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
                {days.map((d) => (
                  <button
                    key={d.value}
                    type="button"
                    role="radio"
                    aria-checked={date === d.value}
                    onClick={() => {
                      setDate(d.value);
                      clear('date');
                    }}
                    className={`${chip(date === d.value)} flex w-16 flex-col items-center justify-center py-2 leading-tight`}
                  >
                    <span className="text-[0.7rem] font-normal opacity-80">{t(`viewings.weekday.${d.weekday}`)}</span>
                    <span className="text-base tabular-nums">{d.day}</span>
                  </button>
                ))}
              </div>
              {date && (
                <p className="mt-1 text-xs text-muted">{formatDate(`${date}T00:00:00`, i18n.resolvedLanguage)}</p>
              )}
              {errors.date && (
                <p role="alert" className="mt-1.5 text-[0.8rem] text-[#b4483c]">
                  {tError(t, errors.date)}
                </p>
              )}
            </div>

            <div>
              <p className="mb-2 text-sm font-medium text-ink-soft">{t('viewings.time')}</p>
              <div role="radiogroup" aria-label={t('viewings.time')} className="flex flex-wrap gap-2">
                {TIME_SLOTS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    role="radio"
                    aria-checked={slot === s}
                    onClick={() => {
                      setSlot(s);
                      clear('slot');
                    }}
                    className={`${chip(slot === s)} tabular-nums`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              {errors.slot && (
                <p role="alert" className="mt-1.5 text-[0.8rem] text-[#b4483c]">
                  {tError(t, errors.slot)}
                </p>
              )}
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                label={t('leads.form.name')}
                autoComplete="name"
                placeholder={t('leads.form.namePlaceholder')}
                value={name}
                maxLength={80}
                onChange={(e) => {
                  setName(e.target.value);
                  clear('name');
                }}
                error={tError(t, errors.name)}
              />
              <PhoneField
                label={t('leads.form.phone')}
                value={phone}
                onChange={(v) => {
                  setPhone(v);
                  clear('phone');
                }}
                error={tError(t, errors.phone)}
              />
            </div>

            <div>
              <label htmlFor={commentId} className="mb-2 block text-sm font-medium text-ink-soft">
                {t('viewings.comment')}
              </label>
              <textarea
                id={commentId}
                rows={3}
                value={comment}
                maxLength={MESSAGE_MAX + 50}
                onChange={(e) => {
                  setComment(e.target.value);
                  clear('message');
                }}
                placeholder={t('viewings.commentPlaceholder')}
                className="input-lux resize-y"
                aria-invalid={errors.message ? 'true' : 'false'}
              />
              {errors.message && (
                <p role="alert" className="mt-1.5 text-[0.8rem] text-[#b4483c]">
                  {tError(t, errors.message)}
                </p>
              )}
            </div>

            {/* Honeypot: hidden from people and screen readers, bots fill it in. */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
              <label htmlFor={honeypotId}>{t('leads.form.honeypot')}</label>
              <input
                id={honeypotId}
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </div>

            <SubmitButton loading={loading}>{t('viewings.submit')}</SubmitButton>
          </motion.form>
        )}
      </AnimatePresence>
    </section>
  );
}
