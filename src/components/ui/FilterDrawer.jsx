import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { CloseIcon } from './Icons';
import { EASE_LUX } from '../Page';

/** Filters on a phone: a panel from the right with a sticky "show results" footer. */
export default function FilterDrawer({ open, onClose, children, footer }) {
  const { t } = useTranslation();

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[90] lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} aria-hidden />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={t('catalog.filters.title')}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.45, ease: EASE_LUX }}
            className="absolute inset-y-0 right-0 flex w-full max-w-sm flex-col bg-ivory shadow-2xl"
          >
            <div className="flex items-center justify-end border-b border-beige px-5 py-3">
              <button
                type="button"
                onClick={onClose}
                aria-label={t('catalog.filters.close')}
                className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-beige"
              >
                <CloseIcon />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-6">{children}</div>
            <div className="border-t border-beige bg-surface p-4">{footer}</div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
