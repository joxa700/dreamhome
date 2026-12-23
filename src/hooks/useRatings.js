import { useCallback, useEffect, useState } from 'react';
import { fetchRatings } from '../lib/reviews';

/** Average ratings of all products: a Map, or null while loading / when there are none to show. */
export function useRatings() {
  const [ratings, setRatings] = useState(null);
  const reload = useCallback(
    () =>
      fetchRatings()
        .then(setRatings)
        .catch(() => {}), // stars are an extra: the page works without them
    []
  );
  useEffect(() => {
    reload();
  }, [reload]);
  return { ratings, reload };
}
