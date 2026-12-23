import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StarIcon } from '../ui/Icons';

const FIVE = [1, 2, 3, 4, 5];

/** Five stars filled to `value` (halves and tenths too). Decorative: pair it with a text. */
export function Stars({ value, className = 'h-4 w-4' }) {
  return (
    <span className="relative inline-flex shrink-0" aria-hidden>
      <span className="flex text-beige-dark">
        {FIVE.map((n) => (
          <StarIcon key={n} className={`${className} shrink-0`} />
        ))}
      </span>
      <span className="absolute inset-y-0 left-0 flex overflow-hidden text-gold" style={{ width: `${(value / 5) * 100}%` }}>
        {FIVE.map((n) => (
          <StarIcon key={n} className={`${className} shrink-0`} />
        ))}
      </span>
    </span>
  );
}

/** "★ 4.5 (12)" for a card. Nothing until the first review. */
export function RatingBadge({ rating, className = '' }) {
  const { t } = useTranslation();
  if (!rating?.reviews) return null;
  const average = rating.average.toFixed(1);
  return (
    <span className={`inline-flex items-center gap-1 text-xs tabular-nums ${className}`}>
      <StarIcon className="h-3.5 w-3.5 text-gold" />
      <span className="sr-only">{t('reviews.averageOf', { average, count: rating.reviews })}</span>
      <span className="font-medium text-ink" aria-hidden>
        {average}
      </span>
      <span className="text-muted" aria-hidden>
        ({rating.reviews})
      </span>
    </span>
  );
}

/** Real radio buttons under the stars, so arrows and screen readers work. */
export function StarInput({ value, onChange, disabled = false }) {
  const { t } = useTranslation();
  const name = useId();
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <fieldset disabled={disabled} className="flex flex-wrap items-center gap-x-3" onPointerLeave={() => setHover(0)}>
      <legend className="mb-1 text-sm font-medium text-ink-soft">{t('reviews.yourRating')}</legend>
      <span className="-ml-1.5 flex">
        {FIVE.map((n) => (
          <label key={n} className="cursor-pointer p-1.5" onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(n)}>
            <input type="radio" name={name} value={n} checked={value === n} onChange={() => onChange(n)} className="peer sr-only" />
            <StarIcon
              className={`h-8 w-8 rounded-md transition-colors duration-150 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold ${
                n <= shown ? 'text-gold' : 'text-beige-dark'
              }`}
            />
            <span className="sr-only">{t('reviews.stars', { count: n })}</span>
          </label>
        ))}
      </span>
      <span className="text-sm text-muted" aria-hidden>
        {shown ? t(`reviews.scale.${shown}`) : t('reviews.pick')}
      </span>
    </fieldset>
  );
}
