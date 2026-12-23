import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { DiscountTag, OldPrice } from '../interior/BundleCard';
import ImageWithFallback from '../ui/ImageWithFallback';
import { ArrowRightIcon, BagIcon, CloseIcon, MinusIcon, PlusIcon, TrashIcon } from '../ui/Icons';
import { QTY_MAX, useCart } from '../../context/CartContext';
import { localized, variantName } from '../../lib/furniture';
import { formatUzs } from '../../utils/format';
import { EASE_LUX } from '../Page';

/*
 * Showroom side panels (no three.js): the drawer shell, the quantity
 * stepper, the variant swatch and the cart itself. On a phone the drawer
 * is a bottom sheet over the joystick; from `sm` up it slides in from the
 * right and leaves the hall — and the kiosk — in view.
 */

/** Right drawer (sm+) / bottom sheet (phone). Esc and a click outside close it. */
export function Drawer({ open, onClose, label, children, wide = false }) {
  const panel = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const prev = document.activeElement;
    const id = requestAnimationFrame(() => panel.current?.querySelector('[data-autofocus]')?.focus());
    return () => {
      cancelAnimationFrame(id);
      prev?.focus?.();
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="pointer-events-auto absolute inset-0 z-50 flex items-end justify-end bg-black/25 backdrop-blur-[2px] sm:items-stretch"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onPointerDown={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label={label}
            initial={{ opacity: 0, x: 0, y: 40 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, y: 40 }}
            transition={{ duration: 0.4, ease: EASE_LUX }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                onClose();
              }
            }}
            className={`flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-beige bg-surface shadow-2xl sm:m-3 sm:max-h-none sm:rounded-[1.5rem] ${
              wide ? 'sm:max-w-[30rem]' : 'sm:max-w-[26rem]'
            }`}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function DrawerHeader({ eyebrow, title, meta, onClose }) {
  const { t } = useTranslation();
  return (
    <div className="flex items-start justify-between gap-3 border-b border-beige px-5 pt-5 pb-4 sm:px-6">
      <div className="min-w-0">
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="mt-1 text-2xl leading-tight">
          {title}
          {meta && <span className="ml-2 align-middle font-sans text-sm text-muted tabular-nums">{meta}</span>}
        </h2>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label={t('interior.cart.close')}
        className="-mr-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-ivory hover:text-ink"
      >
        <CloseIcon className="h-5 w-5" />
      </button>
    </div>
  );
}

/** − 2 + — 1…10. */
export function QtyStepper({ value, onChange, label, size = 'md' }) {
  const { t } = useTranslation();
  const h = size === 'sm' ? 'h-8 w-8' : 'h-10 w-10';
  return (
    <div role="group" aria-label={label} className="inline-flex items-center rounded-full border border-beige bg-surface">
      <button
        type="button"
        onClick={() => onChange(value - 1)}
        disabled={value <= 1}
        aria-label={t('interior.cart.decrease')}
        className={`${h} flex items-center justify-center rounded-full text-ink transition-colors hover:bg-ivory disabled:text-beige-dark disabled:hover:bg-transparent`}
      >
        <MinusIcon className="h-4 w-4" />
      </button>
      <span className={`min-w-7 text-center font-medium text-ink tabular-nums ${size === 'sm' ? 'text-sm' : ''}`} aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(value + 1)}
        disabled={value >= QTY_MAX}
        aria-label={t('interior.cart.increase')}
        className={`${h} flex items-center justify-center rounded-full text-ink transition-colors hover:bg-ivory disabled:text-beige-dark disabled:hover:bg-transparent`}
      >
        <PlusIcon className="h-4 w-4" />
      </button>
    </div>
  );
}

/** A small colour dot with the variant's name (or "Original colour"). */
export function VariantTag({ variant, lng, className = '' }) {
  const { t } = useTranslation();
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs text-muted ${className}`}>
      <span
        className="h-3 w-3 shrink-0 rounded-full border border-black/10"
        style={
          variant
            ? { backgroundColor: variant.hex }
            : { background: 'conic-gradient(from 45deg, #e8dfd0, #b8975a, #4a4844, #e8dfd0)' }
        }
        aria-hidden
      />
      {variant ? variantName(variant, lng) : t('interior.showroom.modal.original')}
    </span>
  );
}

/** "Komplekt −12%" and what is in it. */
export function BundleParts({ line, lng }) {
  const { t } = useTranslation();
  return (
    <div className="mt-1 text-xs leading-relaxed text-muted">
      <p className="flex items-center gap-1.5">
        {t('bundles.one')} <DiscountTag percent={line.discount_percent} className="text-[0.65rem]" />
      </p>
      <p className="mt-0.5">{line.items.map((i) => localized(i, 'name', lng) + (i.qty > 1 ? ` ×${i.qty}` : '')).join(', ')}</p>
    </div>
  );
}

/** `page`: opened from the catalogue, not from the 3D hall (no kiosk to walk to). */
export default function CartPanel({ open, onClose, onCheckout, page = false }) {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage;
  const { lines, count, total, setQty, remove } = useCart();

  return (
    <Drawer open={open} onClose={onClose} label={t('interior.cart.title')}>
      <DrawerHeader
        eyebrow={t('interior.brand')}
        title={t('interior.cart.title')}
        meta={count ? t('interior.cart.count', { count }) : null}
        onClose={onClose}
      />

      {lines.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-8 py-14 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full border border-beige-dark text-gold-dark">
            <BagIcon className="h-6 w-6" />
          </span>
          <p className="mt-5 font-serif text-xl text-ink">{t('interior.cart.empty.title')}</p>
          <p className="mt-2 max-w-xs text-sm leading-relaxed text-ink-soft">{t(page ? 'interior.cart.empty.textPage' : 'interior.cart.empty.text')}</p>
          <button type="button" onClick={onClose} className="btn btn-outline mt-7" data-autofocus>
            {t(page ? 'interior.cart.continue' : 'interior.cart.back')}
          </button>
        </div>
      ) : (
        <>
          <ul className="flex-1 divide-y divide-beige overflow-y-auto px-5 sm:px-6">
            <AnimatePresence initial={false}>
              {lines.map((l) => (
                <motion.li
                  key={l.key}
                  layout
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.3, ease: EASE_LUX }}
                  className="overflow-hidden"
                >
                  <div className="flex gap-3.5 py-4">
                    <ImageWithFallback
                      src={l.bundle_id ? l.items[0]?.thumbnail_url : l.thumbnail_url}
                      alt=""
                      showLabel={false}
                      className="h-[4.5rem] w-[4.5rem] shrink-0 rounded-xl furn-tile"
                      imgClassName="object-contain p-1"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="min-w-0 text-sm leading-snug font-medium text-ink">{localized(l, 'name', lng)}</p>
                        <button
                          type="button"
                          onClick={() => remove(l.key)}
                          aria-label={t('interior.cart.remove', { name: localized(l, 'name', lng) })}
                          className="-mt-1 -mr-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-ivory hover:text-[#a2473c]"
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      </div>
                      {l.bundle_id ? <BundleParts line={l} lng={lng} /> : <VariantTag variant={l.variant} lng={lng} className="mt-1" />}
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                        <QtyStepper size="sm" value={l.qty} onChange={(q) => setQty(l.key, q)} label={t('interior.cart.qty')} />
                        <div className="text-right">
                          {l.bundle_id && <OldPrice value={l.list_price * l.qty} className="block text-[0.7rem]" />}
                          <p className="text-sm font-medium text-ink tabular-nums">{formatUzs(l.price * l.qty, t)}</p>
                          {l.qty > 1 && <p className="text-[0.7rem] text-muted tabular-nums">{t('interior.cart.each', { price: formatUzs(l.price, t) })}</p>}
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>

          <div className="border-t border-beige bg-ivory/60 px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6">
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-sm text-ink-soft">{t('interior.cart.total')}</span>
              <motion.span
                key={total}
                initial={{ opacity: 0.4, y: -3 }}
                animate={{ opacity: 1, y: 0 }}
                className="font-serif text-2xl text-ink tabular-nums"
              >
                {formatUzs(total, t)}
              </motion.span>
            </div>
            <p className="mt-1 text-xs text-muted">{t('interior.cart.priceNote')}</p>
            <button type="button" onClick={onCheckout} className="btn btn-primary mt-4 w-full justify-center py-3.5" data-autofocus>
              {t(page ? 'interior.kiosk.open' : 'interior.cart.toKiosk')}
              <ArrowRightIcon className="h-4 w-4" />
            </button>
          </div>
        </>
      )}
    </Drawer>
  );
}
