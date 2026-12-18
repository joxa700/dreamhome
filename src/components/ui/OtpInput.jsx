import { useRef } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * Six separate digit boxes for an email code.
 * - typing moves to the next box, Backspace on an empty box goes back, arrows move
 * - pasting "123 456" (or SMS / mail autofill into any box) fills them all
 * value: string of up to `length` digits; onChange(value); onComplete(value) once all are filled.
 */
export default function OtpInput({
  value,
  onChange,
  onComplete,
  length = 6,
  disabled = false,
  invalid = false,
  autoFocus = true,
}) {
  const { t } = useTranslation();
  const refs = useRef([]);
  const digits = Array.from({ length }, (_, i) => value[i] ?? '');

  // After React has rendered the new value: onFocus below checks it.
  const focus = (i) =>
    requestAnimationFrame(() => refs.current[Math.max(0, Math.min(length - 1, i))]?.focus());

  const commit = (next) => {
    const clean = next.replace(/\D/g, '').slice(0, length);
    onChange(clean);
    if (clean.length === length) onComplete?.(clean);
    return clean;
  };

  /** Puts `text` (one digit, or several from paste/autofill) at box `i`. */
  const fillFrom = (i, text) => {
    const incoming = text.replace(/\D/g, '');
    if (!incoming) return;
    // Several digits (paste / autofill) fill from the first box when they are a whole code.
    const start = incoming.length >= length ? 0 : i;
    const arr = digits.slice();
    for (let k = 0; k < incoming.length && start + k < length; k++) arr[start + k] = incoming[k];
    // Keep only the leading run of digits: no gaps in the code.
    const joined = arr.join('');
    const clean = commit(joined);
    focus(Math.min(start + incoming.length, length - 1, clean.length));
  };

  const onKeyDown = (i) => (e) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      if (digits[i]) commit(value.slice(0, i) + value.slice(i + 1));
      else if (i > 0) {
        commit(value.slice(0, i - 1) + value.slice(i));
        focus(i - 1);
      }
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      focus(i - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      focus(i + 1);
    }
  };

  return (
    <div className="flex justify-between gap-2 sm:gap-3" role="group" aria-label={t('auth.code.label')}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => (refs.current[i] = el)}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          autoFocus={autoFocus && i === 0}
          maxLength={length}
          disabled={disabled}
          value={d}
          aria-label={t('auth.code.digit', { n: i + 1 })}
          aria-invalid={invalid || undefined}
          onFocus={(e) => {
            // Never type into box 4 while box 2 is empty.
            if (i > value.length) focus(value.length);
            else e.target.select();
          }}
          onChange={(e) => {
            let v = e.target.value;
            // Typed over a filled box without selecting it: keep only the new digit.
            if (d && v.length === 2) v = v[0] === d ? v[1] : v[0];
            fillFrom(i, v);
          }}
          onPaste={(e) => {
            e.preventDefault();
            fillFrom(i, e.clipboardData.getData('text'));
          }}
          onKeyDown={onKeyDown(i)}
          className={`input-lux h-14 w-full min-w-0 px-0 text-center font-serif text-2xl tabular-nums sm:h-16 ${
            invalid ? 'border-[#b4483c]' : ''
          }`}
        />
      ))}
    </div>
  );
}
