import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { Alert, SubmitButton, TextField } from '../ui/FormControls';
import { CheckIcon } from '../ui/Icons';
import { useToast } from '../ui/Toast';
import { useAuth } from '../../context/AuthContext';
import { EASE_LUX } from '../Page';
import { compactErrors, tError, validateFullName } from '../../utils/validation';
import {
  formatUzPhone,
  leadErrorKey,
  leadFieldKey,
  MESSAGE_MAX,
  phoneDigits,
  phoneE164,
  sendLead,
} from '../../lib/leads';

/** +998 phone input: keeps 9 national digits, shows "+998 90 123 45 67". */
export function PhoneField({ label, value, onChange, error, ...props }) {
  const [focused, setFocused] = useState(false);
  const display = value ? formatUzPhone(value) : focused ? '+998 ' : '';

  const handleChange = (e) => {
    let next = phoneDigits(e.target.value);
    // Deleting a space or the "+998 " prefix must still remove a digit.
    if (next === value && e.target.value.length < display.length) next = next.slice(0, -1);
    onChange(next);
  };

  return (
    <TextField
      label={label}
      type="tel"
      inputMode="tel"
      autoComplete="tel"
      placeholder="+998 90 123 45 67"
      value={display}
      onChange={handleChange}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      error={error}
      {...props}
    />
  );
}

export function validateUzPhone(digits) {
  if (!digits) return 'validation.required';
  return phoneE164(digits) ? null : 'validation.phoneUz';
}

function SuccessState({ title, text, actionLabel, onAction }) {
  return (
    <motion.div
      role="status"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: EASE_LUX }}
      className="flex flex-col items-center py-6 text-center"
    >
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#e9f1ea] text-[#3f6b4a]">
        <CheckIcon className="h-7 w-7" />
      </span>
      <h3 className="mt-6 text-2xl sm:text-3xl">{title}</h3>
      <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-soft">{text}</p>
      {onAction && (
        <button type="button" onClick={onAction} className="btn btn-outline mt-8">
          {actionLabel}
        </button>
      )}
    </motion.div>
  );
}

/**
 * Lead form used by the listing modal and the /contact page.
 * `type`: property_inquiry | contact | sell_request.
 */
export default function LeadForm({
  type,
  propertyId = null,
  defaultMessage = '',
  messagePlaceholder,
  submitLabel,
  onDone,
  doneLabel,
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const { profile } = useAuth();
  const messageId = useId();
  const honeypotId = useId();
  const formRef = useRef(null);

  const initialPhone = phoneE164(profile?.phone) ? phoneDigits(profile.phone) : '';
  const [name, setName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(initialPhone);
  const [message, setMessage] = useState(defaultMessage);
  const [website, setWebsite] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const clearError = (field) => {
    setErrors((e) => ({ ...e, [field]: null }));
    setServerError('');
  };

  const submit = async (e) => {
    e.preventDefault();
    const found = compactErrors({
      name: validateFullName(name),
      phone: validateUzPhone(phone),
      message: message.length > MESSAGE_MAX ? 'leads.errors.messageLong' : null,
    });
    setErrors(found);
    setServerError('');
    if (Object.keys(found).length) {
      formRef.current?.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }

    setLoading(true);
    try {
      await sendLead({
        type,
        name: name.trim(),
        phone: phoneE164(phone),
        message: message.trim(),
        property_id: propertyId,
        website,
      });
      setSent(true);
      toast.show(t('leads.toast.sent'));
    } catch (err) {
      if (err.fields) {
        setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, code]) => [k, leadFieldKey(code)])));
      }
      setServerError(t(leadErrorKey(err.code)));
    } finally {
      setLoading(false);
    }
  };

  const again = () => {
    setSent(false);
    setMessage(defaultMessage);
  };

  return (
    <AnimatePresence mode="wait" initial={false}>
      {sent ? (
        <SuccessState
          key="done"
          title={t('leads.success.title')}
          text={t(`leads.success.text.${type}`)}
          actionLabel={doneLabel ?? t('leads.success.again')}
          onAction={onDone ?? again}
        />
      ) : (
        <motion.form
          key="form"
          ref={formRef}
          onSubmit={submit}
          noValidate
          exit={{ opacity: 0, y: -8 }}
          className="relative space-y-5"
        >
          <Alert>{serverError}</Alert>

          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              label={t('leads.form.name')}
              autoComplete="name"
              placeholder={t('leads.form.namePlaceholder')}
              value={name}
              maxLength={80}
              onChange={(e) => {
                setName(e.target.value);
                clearError('name');
              }}
              error={tError(t, errors.name)}
            />
            <PhoneField
              label={t('leads.form.phone')}
              value={phone}
              onChange={(v) => {
                setPhone(v);
                clearError('phone');
              }}
              error={tError(t, errors.phone)}
            />
          </div>

          <div>
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <label htmlFor={messageId} className="block text-sm font-medium text-ink-soft">
                {t('leads.form.message')}
              </label>
              <span className={`text-xs tabular-nums ${message.length > MESSAGE_MAX ? 'text-[#b4483c]' : 'text-muted'}`}>
                {message.length}/{MESSAGE_MAX}
              </span>
            </div>
            <textarea
              id={messageId}
              rows={4}
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                clearError('message');
              }}
              placeholder={messagePlaceholder}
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

          <SubmitButton loading={loading}>{submitLabel ?? t('leads.form.submit')}</SubmitButton>
          <p className="text-center text-xs leading-relaxed text-muted">{t('leads.form.consent')}</p>
        </motion.form>
      )}
    </AnimatePresence>
  );
}
