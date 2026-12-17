import { useId } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { LANGUAGES } from '../../i18n';

export default function LanguageSwitcher({ className = '' }) {
  const { t, i18n } = useTranslation();
  const current = i18n.resolvedLanguage;
  // Unique per instance: desktop and mobile switchers are mounted together.
  const pillId = `lang-pill-${useId()}`;

  return (
    <div
      role="group"
      aria-label={t('nav.language')}
      className={`relative inline-flex items-center rounded-full border border-beige bg-white/70 p-0.5 ${className}`}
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
              active ? 'text-white' : 'text-ink-soft hover:text-ink'
            }`}
          >
            {active && (
              <motion.span
                layoutId={pillId}
                className="absolute inset-0 -z-10 rounded-full bg-ink"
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
