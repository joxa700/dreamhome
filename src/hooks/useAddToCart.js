import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../components/ui/Toast';
import { useCart } from '../context/CartContext';
import { localized } from '../lib/furniture';

/** Puts a product in the cart and says so. Returns false when the cart is full. */
export function useAddToCart() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const { add } = useCart();
  return useCallback(
    (product, variant = null, qty = 1) => {
      const ok = add(product, variant, qty);
      toast.show(ok ? t('interior.cart.added', { name: localized(product, 'name', i18n.resolvedLanguage), count: qty }) : t('interior.cart.full'));
      return ok;
    },
    [add, toast, t, i18n.resolvedLanguage]
  );
}
