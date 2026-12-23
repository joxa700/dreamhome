import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../components/ui/Toast';
import { useCart } from '../context/CartContext';
import { localized } from '../lib/furniture';

/** Puts a whole bundle in the cart and says so. */
export function useAddBundle() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const { addBundle } = useCart();
  return useCallback(
    (bundle) => {
      const ok = addBundle(bundle);
      toast.show(ok ? t('bundles.added', { name: localized(bundle, 'name', i18n.resolvedLanguage) }) : t('bundles.full'));
      return ok;
    },
    [addBundle, toast, t, i18n.resolvedLanguage]
  );
}
