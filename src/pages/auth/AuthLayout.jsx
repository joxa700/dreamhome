import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import Page, { EASE_LUX } from '../../components/Page';

export default function AuthLayout({ title, subtitle, children, footer }) {
  const { t } = useTranslation();
  return (
    <Page className="container-lux py-10 sm:py-16 lg:py-20">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-3xl border border-beige bg-white shadow-[0_30px_80px_-40px_rgba(31,31,31,0.25)] lg:grid-cols-[0.9fr_1fr]">
        {/* Decorative panel */}
        <div className="relative hidden overflow-hidden bg-ink p-12 text-white lg:flex lg:flex-col lg:justify-end">
          <div aria-hidden className="absolute -top-24 -right-24 h-80 w-80 rounded-full border border-gold/30" />
          <div aria-hidden className="absolute -top-8 -right-8 h-48 w-48 rounded-full border border-white/10" />
          <div aria-hidden className="absolute top-16 left-12 h-px w-16 bg-gold" />
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: EASE_LUX, delay: 0.2 }}
          >
            <p className="eyebrow text-gold">{t('app.name')}</p>
            <h2 className="mt-4 text-4xl leading-tight">{t('auth.panel.title')}</h2>
            <p className="mt-5 max-w-xs leading-relaxed text-white/65">{t('auth.panel.text')}</p>
          </motion.div>
        </div>

        {/* Form */}
        <div className="p-7 sm:p-12">
          <h1 className="text-3xl sm:text-4xl">{title}</h1>
          {subtitle && <p className="mt-3 text-ink-soft">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 border-t border-beige pt-6 text-center text-sm text-ink-soft">{footer}</div>}
        </div>
      </div>
    </Page>
  );
}
