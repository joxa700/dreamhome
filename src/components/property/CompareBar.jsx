import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useCompare } from '../../hooks/useCompare';
import { ArrowRightIcon, CloseIcon, CompareIcon, HomeIcon } from '../ui/Icons';
import { sized } from '../../lib/images';
import { EASE_LUX } from '../Page';

const BAR_SPACE = '5.5rem';

/** Floating "Taqqoslash (2)" bar, shown on every public page while the compare list is not empty. */
export default function CompareBar() {
  const { t } = useTranslation();
  const { items, count, max, remove, clear } = useCompare();
  const { pathname } = useLocation();
  const visible = count > 0 && pathname !== '/compare';

  // Lift toasts above the bar while it is on screen.
  useEffect(() => {
    const root = document.documentElement;
    if (visible) root.style.setProperty('--dh-bottom-bar', BAR_SPACE);
    else root.style.removeProperty('--dh-bottom-bar');
    return () => root.style.removeProperty('--dh-bottom-bar');
  }, [visible]);

  return (
    <>
      {/* Keeps the footer readable above the fixed bar. */}
      {visible && <div aria-hidden style={{ height: BAR_SPACE }} />}
      <AnimatePresence>
        {visible && (
          <motion.aside
            aria-label={t('compare.bar.label')}
            initial={{ y: 96, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 96, opacity: 0 }}
            transition={{ duration: 0.45, ease: EASE_LUX }}
            className="fixed inset-x-0 bottom-0 z-[90] px-3 pb-3 sm:px-6 sm:pb-5"
          >
            <div className="mx-auto flex max-w-3xl items-center gap-3 rounded-full border border-white/10 bg-band py-2 pr-2 pl-3 text-white shadow-2xl shadow-ink/30 sm:gap-4 sm:pl-4">
              <ul className="flex shrink-0 -space-x-2.5">
                {items.map((item) => (
                  <li key={item.id} className="group relative">
                    {item.image ? (
                      <img
                        src={sized(item.image, 120)}
                        alt={item.title}
                        className="h-10 w-10 rounded-full border-2 border-ink bg-beige object-cover"
                      />
                    ) : (
                      <span
                        role="img"
                        aria-label={item.title}
                        className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-ink bg-beige text-muted"
                      >
                        <HomeIcon className="h-4 w-4" />
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => remove(item.id)}
                      aria-label={t('compare.removeNamed', { title: item.title })}
                      className="absolute inset-0 flex items-center justify-center rounded-full bg-black/70 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                    >
                      <CloseIcon className="h-4 w-4" />
                    </button>
                  </li>
                ))}
                {Array.from({ length: max - count }, (_, i) => (
                  <li
                    key={`empty-${i}`}
                    aria-hidden
                    className="hidden h-10 w-10 rounded-full border-2 border-dashed border-white/25 bg-band sm:block"
                  />
                ))}
              </ul>

              <p className="min-w-0 flex-1 truncate text-sm">
                <span className="hidden text-white/60 sm:inline">{t('compare.bar.hint', { count, max })}</span>
                <span className="sm:hidden">{t('compare.bar.short', { count, max })}</span>
              </p>

              <button
                type="button"
                onClick={clear}
                className="hidden shrink-0 rounded-full px-3 py-2 text-xs text-white/60 transition-colors hover:bg-white/10 hover:text-white sm:block"
              >
                {t('compare.clear')}
              </button>
              <Link to="/compare" className="btn btn-gold shrink-0 px-4 py-2.5 sm:px-5">
                <CompareIcon className="h-4 w-4" />
                {t('compare.bar.open', { count })}
                <ArrowRightIcon className="hidden h-4 w-4 sm:block" />
              </Link>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
}
