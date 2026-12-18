import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import Page, { EASE_LUX } from '../../components/Page';
import ImageWithFallback from '../../components/ui/ImageWithFallback';
import { SITE_IMAGES, sized } from '../../lib/images';

export default function AuthLayout({ title, subtitle, children, footer }) {
  const { t } = useTranslation();
  return (
    <Page className="container-lux py-10 sm:py-16 lg:py-20">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-3xl border border-beige bg-white shadow-[0_24px_60px_-40px_rgba(31,31,31,0.25)] lg:grid-cols-[0.9fr_1fr]">
        {/* Photo panel: a real home, text on the dark lower edge */}
        <div className="relative hidden overflow-hidden bg-ink p-12 text-white lg:flex lg:flex-col lg:justify-end">
          <div aria-hidden className="absolute inset-0">
            <ImageWithFallback
              src={sized(SITE_IMAGES.house, 1000)}
              alt=""
              showLabel={false}
              className="h-full w-full"
            />
          </div>
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink via-ink/60 to-ink/10" />
          <motion.div
            className="relative"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE_LUX, delay: 0.1 }}
          >
            <h2 className="text-4xl leading-tight">{t('auth.panel.title')}</h2>
            <p className="mt-4 max-w-xs leading-relaxed text-white/75">{t('auth.panel.text')}</p>
          </motion.div>
        </div>

        {/* Form */}
        <div className="p-7 sm:p-12">
          <h1 className="text-3xl sm:text-4xl">{title}</h1>
          {subtitle && <p className="mt-3 text-ink-soft [overflow-wrap:anywhere]">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 border-t border-beige pt-6 text-center text-sm text-ink-soft">{footer}</div>}
        </div>
      </div>
    </Page>
  );
}
