import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from '../ui/Modal';
import Spinner from '../ui/Spinner';
import { BagIcon, CubeIcon, RulerIcon } from '../ui/Icons';
import { localized, variantName } from '../../lib/furniture';
import { formatUzs } from '../../utils/format';
import { productFacts } from './Hud';
import { QtyStepper } from './CartPanel';

/*
 * Product card of the showroom: a 360° viewer (its own small canvas, in the
 * showroom chunk), colour variants that recolour the piece live — here and
 * on the showroom floor — dimension lines, the description, a quantity and "Savatga": the
 * page adds the line to the cart and flies the thumbnail to the cart button.
 */

const ProductViewer = lazy(() => import('./ProductViewer'));

export default function ProductModal({ product, zone, variant, onVariant, onAdd, onClose }) {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage;
  const [dims, setDims] = useState(false);
  const [failed, setFailed] = useState(false);
  const [qty, setQty] = useState(1);
  const addButton = useRef(null);
  // every product opens with one piece
  useEffect(() => setQty(1), [product?.id]);
  const open = Boolean(product);
  const f = product ? productFacts(product, t, lng) : null;
  const variants = Array.isArray(product?.variants) ? product.variants : [];

  return (
    <Modal open={open} onClose={onClose} title={f?.name ?? ''} subtitle={zone ? t(`interior.zones.${zone}`) : ''} size="max-w-4xl">
      {product && (
        <div className="mt-6 grid gap-6 md:grid-cols-[1.15fr_1fr] md:gap-8">
          {/* viewer */}
          <div className="relative aspect-square overflow-hidden rounded-2xl bg-gradient-to-b from-ivory to-beige/60">
            {failed ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-sm text-muted">
                <CubeIcon className="h-8 w-8 text-gold-dark" />
                {t('interior.showroom.modal.noModel')}
              </div>
            ) : (
              <Suspense
                fallback={
                  <div className="flex h-full items-center justify-center">
                    <Spinner />
                  </div>
                }
              >
                <ProductViewer
                  product={product}
                  hex={variant?.hex ?? null}
                  dims={dims}
                  dimLabels={{
                    w: t('interior.showroom.modal.cm', { value: product.width_cm }),
                    d: t('interior.showroom.modal.cm', { value: product.depth_cm }),
                    h: t('interior.showroom.modal.cm', { value: product.height_cm }),
                  }}
                  onError={() => setFailed(true)}
                />
              </Suspense>
            )}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-3">
              <span className="rounded-full bg-surface/85 px-3 py-1 text-[0.7rem] text-ink-soft backdrop-blur">
                {t('interior.showroom.modal.drag')}
              </span>
              <button
                type="button"
                aria-pressed={dims}
                onClick={() => setDims((v) => !v)}
                className={`pointer-events-auto flex min-h-10 items-center gap-2 rounded-full border px-3.5 text-xs font-medium transition-colors duration-200 ${
                  dims ? 'border-ink bg-ink text-on-ink' : 'border-beige bg-surface text-ink-soft hover:text-ink'
                }`}
              >
                <RulerIcon className="h-4 w-4" />
                {t('interior.showroom.modal.dims')}
              </button>
            </div>
          </div>

          {/* details */}
          <div className="flex flex-col">
            <p className="font-serif text-2xl text-ink tabular-nums">{f.price}</p>

            <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-5 gap-y-2.5 text-sm">
              <dt className="text-muted">{t('interior.showroom.modal.material')}</dt>
              <dd className="text-ink">{f.materials || '—'}</dd>
              <dt className="text-muted">{t('interior.showroom.modal.size')}</dt>
              <dd className="text-ink tabular-nums">{f.dims}</dd>
            </dl>

            {variants.length > 0 && (
              <div className="mt-6">
                <p className="text-sm text-muted">
                  {t('interior.showroom.modal.color')}:{' '}
                  <span className="text-ink">{variant ? variantName(variant, lng) : t('interior.showroom.modal.original')}</span>
                </p>
                <div className="mt-3 flex flex-wrap gap-2.5" role="radiogroup" aria-label={t('interior.showroom.modal.color')}>
                  <Swatch
                    label={t('interior.showroom.modal.original')}
                    checked={!variant}
                    onClick={() => onVariant(null)}
                    style={{ background: 'conic-gradient(from 45deg, #e8dfd0, #b8975a, #4a4844, #e8dfd0)' }}
                  />
                  {variants.map((v, i) => (
                    <Swatch
                      key={`${v.hex}-${i}`}
                      label={variantName(v, lng)}
                      checked={variant?.hex === v.hex}
                      onClick={() => onVariant(v)}
                      style={{ backgroundColor: v.hex }}
                    />
                  ))}
                </div>
              </div>
            )}

            {localized(product, 'description', lng) && (
              <p className="mt-6 text-sm leading-relaxed text-ink-soft">{localized(product, 'description', lng)}</p>
            )}

            <div className="mt-auto pt-7">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-muted">{t('interior.cart.qty')}</span>
                <QtyStepper value={qty} onChange={setQty} label={t('interior.cart.qty')} />
              </div>
              <button
                ref={addButton}
                type="button"
                onClick={() => onAdd(product, variant, qty, addButton.current)}
                className="btn btn-primary mt-4 w-full justify-center py-3.5"
              >
                <BagIcon className="h-4 w-4" />
                {t('interior.showroom.modal.addToCart')}
                <span className="font-normal opacity-75 tabular-nums">· {formatUzs(product.price_uzs * qty, t)}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

function Swatch({ label, checked, onClick, style }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`h-9 w-9 rounded-full border border-black/10 transition-[box-shadow,transform] duration-200 hover:-translate-y-px ${
        checked ? 'shadow-[0_0_0_2px_#fff,0_0_0_3.5px_#1f1f1f]' : ''
      }`}
      style={style}
    />
  );
}
