import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { CubeIcon } from '../ui/Icons';

/*
 * Full-screen loading state of the 3D tour. Tiny and free of three.js, so it
 * can also be the Suspense fallback while the tour chunk downloads.
 * stage: "engine" (the JS chunk, no percentage yet) | "models" (GLB files).
 */
export function TourLoader({ visible = true, progress = null, title, stage = 'engine' }) {
  const { t } = useTranslation();
  const pct = progress == null ? null : Math.round(progress);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="tour-loader"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.6 } }}
          className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-ivory px-6 text-center"
          role="status"
          aria-live="polite"
        >
          <span className="flex h-16 w-16 items-center justify-center rounded-full border border-beige-dark text-gold-dark">
            <CubeIcon className="h-7 w-7 animate-[spin_6s_linear_infinite]" />
          </span>
          <p className="eyebrow mt-8">{t('tour.eyebrow')}</p>
          <h1 className="mt-3 max-w-xl text-2xl leading-tight sm:text-4xl">{title || t('tour.loading')}</h1>

          <div className="mt-10 w-64 max-w-full">
            <div className="h-[3px] overflow-hidden rounded-full bg-beige">
              {pct == null ? (
                <div className="tour-indeterminate h-full w-1/3 rounded-full bg-gold" />
              ) : (
                <div
                  className="h-full rounded-full bg-gold transition-[width] duration-500 ease-[var(--ease-lux)]"
                  style={{ width: `${Math.max(pct, 4)}%` }}
                />
              )}
            </div>
            <div className="mt-3 flex items-center justify-between text-xs text-muted">
              <span>{stage === 'engine' ? t('tour.loadingEngine') : t('tour.loadingModels')}</span>
              {pct != null && <span className="tabular-nums">{pct}%</span>}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
