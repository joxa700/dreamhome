import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../components/ui/Toast';
import { COMPARE_MAX, compareList, toggleCompare } from '../lib/localList';

/** Compare list (localStorage, max 3) with a toast for every change. */
export function useCompare() {
  const items = compareList.use();
  const { t } = useTranslation();
  const toast = useToast();

  const toggle = useCallback(
    (property) => {
      const result = toggleCompare(property);
      toast.show(t(`compare.toast.${result}`, { max: COMPARE_MAX }));
      return result;
    },
    [t, toast]
  );

  const remove = useCallback(
    (id) => {
      compareList.remove(id);
      toast.show(t('compare.toast.removed'));
    },
    [t, toast]
  );

  const clear = useCallback(() => {
    compareList.clear();
    toast.show(t('compare.toast.cleared'));
  }, [t, toast]);

  return {
    items,
    count: items.length,
    max: COMPARE_MAX,
    has: (id) => items.some((x) => x.id === id),
    toggle,
    remove,
    clear,
  };
}
