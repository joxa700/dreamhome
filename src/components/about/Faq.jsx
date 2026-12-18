import { useId, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { EASE_LUX } from '../Page';
import { PlusIcon } from '../ui/Icons';

export const FAQ_KEYS = ['whoPosts', 'moderation', 'contact', 'account', 'privacy', 'prices', 'tour', 'mortgage'];

function Item({ k, open, onToggle }) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <li className="border-b border-beige">
      <h3 className="font-sans">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={id}
          className="group flex w-full items-center justify-between gap-6 py-6 text-left"
        >
          <span className="font-serif text-xl transition-colors group-hover:text-gold-dark sm:text-2xl">
            {t(`about.faq.items.${k}.q`)}
          </span>
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-all duration-400 ${
              open ? 'rotate-45 border-ink bg-ink text-on-ink' : 'border-beige-dark text-ink group-hover:border-ink'
            }`}
          >
            <PlusIcon className="h-4 w-4" />
          </span>
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={id}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.4, ease: EASE_LUX }}
            className="overflow-hidden"
          >
            <p className="max-w-2xl pb-7 leading-relaxed text-ink-soft">{t(`about.faq.items.${k}.a`)}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

export default function Faq() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(FAQ_KEYS[0]);
  return (
    <section className="border-t border-beige bg-surface">
      <div className="container-lux grid gap-10 py-20 sm:py-28 lg:grid-cols-[1fr_2fr] lg:gap-16">
        <div>
          <p className="eyebrow">{t('about.faq.eyebrow')}</p>
          <h2 className="mt-3 text-3xl sm:text-5xl">{t('about.faq.title')}</h2>
        </div>
        <ul className="border-t border-beige">
          {FAQ_KEYS.map((k) => (
            <Item key={k} k={k} open={open === k} onToggle={() => setOpen(open === k ? null : k)} />
          ))}
        </ul>
      </div>
    </section>
  );
}
