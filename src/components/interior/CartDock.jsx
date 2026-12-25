import { useEffect, useImperativeHandle, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import CartPanel from '../showroom/CartPanel';
import CheckoutPanel from '../showroom/CheckoutPanel';
import { BagIcon } from '../ui/Icons';
import { useCart } from '../../context/CartContext';
import { formatUzs } from '../../utils/format';

/*
 * The Interior cart outside the 3D hall (catalogue, product page): a
 * floating button and the showroom's own cart and checkout panels.
 * `button={false}` with a `ref` ({ open }): the page has its own button.
 */
export default function CartDock({ ref, button = true }) {
  const { t } = useTranslation();
  const cart = useCart();
  const [panel, setPanel] = useState(null); // null | 'cart' | 'checkout'

  useImperativeHandle(ref, () => ({ open: () => setPanel('cart') }), []);

  useEffect(() => {
    if (!panel) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [panel]);

  return createPortal(
    <>
      {button && cart.count > 0 && (
        <button
          type="button"
          onClick={() => setPanel('cart')}
          aria-label={t('interior.cart.open', { count: cart.count })}
          // Left of the assistant's button (AssistantWidget), and moves out of the page's way with it (useDodge).
          data-floating=""
          style={{
            bottom: 'calc(max(1.25rem, env(safe-area-inset-bottom)) + var(--dh-bottom-bar, 0px))',
            translate: '0 var(--dh-dodge, 0px)',
            transition: 'translate 0.3s var(--ease-lux), transform 0.35s var(--ease-lux), background-color 0.35s var(--ease-lux)',
          }}
          className="btn btn-primary fixed right-[5.25rem] z-40 h-14 pr-5 pl-4 shadow-xl shadow-black/20 sm:right-[6.25rem]"
        >
          <span className="relative">
            <BagIcon className="h-5 w-5" />
            <span key={cart.count} className="cart-bump absolute -top-2.5 -right-2.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1 text-[0.65rem] font-semibold text-white tabular-nums">
              {cart.count}
            </span>
          </span>
          <span className="ml-2 tabular-nums">{formatUzs(cart.total, t)}</span>
        </button>
      )}
      <div className="pointer-events-none fixed inset-0 z-[95]">
        <CartPanel page open={panel === 'cart'} onClose={() => setPanel(null)} onCheckout={() => setPanel('checkout')} />
        <CheckoutPanel page open={panel === 'checkout'} onClose={() => setPanel(null)} />
      </div>
    </>,
    document.body
  );
}
