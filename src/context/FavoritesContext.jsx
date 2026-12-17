import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';
import { useToast } from '../components/ui/Toast';

/*
 * Favorites of the logged-in user, as a Set of property ids.
 * toggle() is optimistic: the heart changes at once, and goes back with a
 * toast if the database refuses. A guest is sent to /login and comes back
 * to the same page; the heart they pressed is then saved automatically.
 */

const FavoritesContext = createContext(null);
const PENDING_KEY = 'dh_pending_favorite';

export function FavoritesProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [ids, setIds] = useState(() => new Set());
  const [loaded, setLoaded] = useState(false);
  const busy = useRef(new Set());

  useEffect(() => {
    setIds(new Set());
    setLoaded(false);
    if (!userId) return;
    let alive = true;
    supabase
      .from('favorites')
      .select('property_id')
      .eq('user_id', userId)
      .then(({ data, error }) => {
        if (!alive) return;
        if (!error) setIds(new Set((data ?? []).map((r) => r.property_id)));
        setLoaded(true);
      });
    return () => {
      alive = false;
    };
  }, [userId]);

  const write = useCallback(
    async (propertyId, add) => {
      if (busy.current.has(propertyId)) return;
      busy.current.add(propertyId);

      setIds((prev) => {
        const next = new Set(prev);
        if (add) next.add(propertyId);
        else next.delete(propertyId);
        return next;
      });

      const { error } = add
        ? await supabase.from('favorites').upsert(
            { user_id: userId, property_id: propertyId },
            { onConflict: 'user_id,property_id', ignoreDuplicates: true }
          )
        : await supabase.from('favorites').delete().eq('user_id', userId).eq('property_id', propertyId);

      busy.current.delete(propertyId);

      if (error) {
        setIds((prev) => {
          const next = new Set(prev);
          if (add) next.delete(propertyId);
          else next.add(propertyId);
          return next;
        });
        toast.show(t('favorites.toast.error'));
        return;
      }
      toast.show(t(add ? 'favorites.toast.added' : 'favorites.toast.removed'));
    },
    [userId, t, toast]
  );

  const toggle = useCallback(
    (propertyId) => {
      if (!userId) {
        sessionStorage.setItem(PENDING_KEY, propertyId);
        toast.show(t('favorites.toast.login'));
        navigate('/login', { state: { from: location.pathname + location.search } });
        return;
      }
      write(propertyId, !ids.has(propertyId));
    },
    [userId, ids, write, navigate, location.pathname, location.search, t, toast]
  );

  // Finish the heart a guest pressed before logging in.
  useEffect(() => {
    if (!userId || !loaded) return;
    const pending = sessionStorage.getItem(PENDING_KEY);
    if (!pending) return;
    sessionStorage.removeItem(PENDING_KEY);
    if (!ids.has(pending)) write(pending, true);
  }, [userId, loaded, ids, write]);

  const value = useMemo(
    () => ({ ids, count: ids.size, loaded, isFavorite: (id) => ids.has(id), toggle }),
    [ids, loaded, toggle]
  );

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites() {
  const ctx = useContext(FavoritesContext);
  if (!ctx) throw new Error('useFavorites must be used inside <FavoritesProvider>');
  return ctx;
}
