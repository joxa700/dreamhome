import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { EyeIcon, EyeOffIcon } from './Icons';

function FieldError({ id, message }) {
  return (
    <AnimatePresence initial={false}>
      {message && (
        <motion.p
          id={id}
          role="alert"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="mt-1.5 text-[0.8rem] text-[#b4483c]"
        >
          {message}
        </motion.p>
      )}
    </AnimatePresence>
  );
}

export function TextField({ label, error, className = '', ...props }) {
  const id = useId();
  const errId = `${id}-err`;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-ink-soft">
        {label}
      </label>
      <input
        id={id}
        className="input-lux"
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={error ? errId : undefined}
        {...props}
      />
      <FieldError id={errId} message={error} />
    </div>
  );
}

export function PasswordField({ label, error, className = '', ...props }) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const id = useId();
  const errId = `${id}-err`;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-ink-soft">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          className="input-lux pr-12"
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={error ? errId : undefined}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? t('auth.hidePassword') : t('auth.showPassword')}
          className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-muted transition-colors hover:text-ink"
        >
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      </div>
      <FieldError id={errId} message={error} />
    </div>
  );
}

export function SubmitButton({ loading, children, className = '' }) {
  const { t } = useTranslation();
  return (
    <button type="submit" disabled={loading} className={`btn btn-primary w-full py-3.5 ${className}`}>
      {loading ? (
        <>
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
          {t('common.loading')}
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function Alert({ type = 'error', children }) {
  const styles =
    type === 'error'
      ? 'border-[#e7c3bd] bg-[#fbf1ef] text-[#8f3a30]'
      : 'border-[#d9cfb4] bg-[#f7f2e6] text-[#5e4d28]';
  return (
    <AnimatePresence initial={false}>
      {children && (
        <motion.div
          role={type === 'error' ? 'alert' : 'status'}
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          className={`rounded-xl border px-4 py-3 text-sm leading-relaxed ${styles}`}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** On / off switch. `label` is read by screen readers; pass `children` to show it. */
export function Toggle({ checked, onChange, label, disabled = false, children, className = '' }) {
  return (
    <label className={`inline-flex cursor-pointer items-center gap-3 ${disabled ? 'cursor-not-allowed opacity-60' : ''} ${className}`}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={children ? undefined : label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
          checked ? 'bg-[#3f6b4a]' : 'bg-beige-dark'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-300 ${
            checked ? 'translate-x-5' : ''
          }`}
        />
      </button>
      {children && <span className="text-sm text-ink-soft">{children}</span>}
    </label>
  );
}
