import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { EASE_LUX } from '../../components/Page';
import { useAuthShell } from '../../layouts/AuthShell';

/**
 * Frosted-glass card over the video ground (the shell). Hidden until the
 * intro is over, then rises softly; on login ↔ register it rises again.
 */
export default function AuthLayout({ title, subtitle, children, footer }) {
  const { t } = useTranslation();
  const { introDone } = useAuthShell();
  return (
    <div className="auth-stage container-lux flex flex-1 items-center pt-24 pb-10 sm:pt-28">
      <div className="grid w-full items-center gap-10 lg:grid-cols-[1fr_29rem] lg:gap-16 xl:grid-cols-[1fr_31rem]">
        {/* Tagline over the video (desktop only: on a phone the form is the page) */}
        <motion.div
          className="hidden max-w-xl lg:block"
          initial={{ opacity: 0, y: 18 }}
          animate={introDone ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
          transition={{ duration: 0.9, ease: EASE_LUX, delay: 0.15 }}
        >
          <p className="eyebrow text-gold">{t('app.name')}</p>
          <h2 className="mt-4 text-5xl leading-[1.08] text-ivory xl:text-6xl">{t('auth.panel.title')}</h2>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-white/70">{t('auth.panel.text')}</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 28 }}
          animate={introDone ? { opacity: 1, y: 0 } : { opacity: 0, y: 28 }}
          transition={{ duration: 0.8, ease: EASE_LUX }}
          className="glass-card mx-auto w-full max-w-[31rem] p-6 sm:p-9 lg:mx-0 lg:justify-self-end"
        >
          <h1 className="text-[1.75rem] leading-tight sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-2.5 text-sm leading-relaxed text-ink-soft [overflow-wrap:anywhere]">{subtitle}</p>}
          <div className="mt-6">{children}</div>
          {footer && <div className="mt-6 border-t border-beige pt-5 text-center text-sm text-ink-soft">{footer}</div>}
        </motion.div>
      </div>
    </div>
  );
}
