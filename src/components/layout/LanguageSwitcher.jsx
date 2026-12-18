import { useId } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { LANGUAGES } from '../../i18n';

/** tone: 'light' (default, for ivory grounds) | 'dark' (over video / dark glass). */
export default function LanguageSwitcher({ className = '', tone = 'light' }) {
  const dark = tone === 'dark';
  const { t, i18n } = useTranslation();
  const current = i18n.resolvedLanguage;
  // Unique per instance: desktop and mobile switchers are mounted together.
  const pillId = `lang-pill-${useId()}`;

  return (
    <div
      role="group"
      aria-label={t('nav.language')}
      className={`relative inline-flex items-center rounded-full border p-0.5 ${
        dark ? 'border-white/20 bg-black/25 backdrop-blur-md' : 'border-beige bg-surface/70'
      } ${className}`}
    >
      {LANGUAGES.map((lng) => {
        const active = current === lng;
        return (
          <button
            key={lng}
            type="button"
            onClick={() => i18n.changeLanguage(lng)}
            title={t(`languages.${lng}`)}
            aria-pressed={active}
            className={`relative z-10 rounded-full px-2.5 py-1 text-[0.7rem] font-medium tracking-[0.15em] uppercase transition-colors duration-300 ${
              active
                ? dark
                  ? 'text-[#17140f]'
                  : 'text-on-ink'
                : dark
                  ? 'text-white/70 hover:text-white'
                  : 'text-ink-soft hover:text-ink'
            }`}
          >
            {active && (
              <motion.span
                layoutId={pillId}
                className={`absolute inset-0 -z-10 rounded-full ${dark ? 'bg-gold' : 'bg-ink'}`}
                transition={{ type: 'spring', stiffness: 400, damping: 34 }}
              />
            )}
            {lng}
          </button>
        );
      })}
    </div>
  );
}
