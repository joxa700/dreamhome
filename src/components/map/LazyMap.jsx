import { Component, lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useInView } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { withPlaces } from '../../lib/properties';
import { locate } from '../../utils/geo';

/*
 * The way to every map: Leaflet (code, styles, tiles) is loaded only when the
 * box is about to be seen. If it cannot be loaded, the page stays as it is.
 */
export const ListingsMap = lazy(() => import('./ListingsMap'));
export const LocationPicker = lazy(() => import('./LocationPicker'));
const LocationMap = lazy(() => import('./LocationMap'));

class MapBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** `className` gives the height. */
export default function LazyMap({ className = '', children }) {
  const { t, i18n } = useTranslation();
  const ref = useRef(null);
  const near = useInView(ref, { once: true, margin: '300px 0px' });
  return (
    // isolate: Leaflet's z-indexes (up to 1000) stay below the navbar and the modals.
    <div ref={ref} className={`relative isolate overflow-hidden rounded-3xl border border-beige bg-beige/50 ${className}`}>
      <MapBoundary
        fallback={<p className="flex h-full items-center justify-center p-6 text-center text-sm text-ink-soft">{t('map.failed')}</p>}
      >
        {/* key: a map's controls and labels are written once, in the language it was made in. */}
        <Suspense key={i18n.resolvedLanguage} fallback={<div className="h-full animate-pulse bg-beige/70" aria-hidden />}>{near && children}</Suspense>
      </MapBoundary>
    </div>
  );
}

/** The same point as on the catalogue's map. Mounted when the box is near, so the points are not loaded before. */
function OwnPoint({ property, centre }) {
  const [point, setPoint] = useState(null);
  useEffect(() => {
    let alive = true;
    withPlaces([property])
      .then(([p]) => alive && setPoint(p.place))
      .catch(() => alive && setPoint(centre));
    return () => {
      alive = false;
    };
    // `centre` is worked out from the same property.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [property]);
  if (!point) return <div className="h-full animate-pulse bg-beige/70" aria-hidden />;
  return <LocationMap lat={point.lat} lng={point.lng} level={point.level} centreLat={centre.lat} centreLng={centre.lng} />;
}

/** Where a listing is, with a note when only its district or city is known. Nothing when even that is unknown. */
export function PropertyLocation({ property, className = 'h-72 sm:h-80' }) {
  const { t } = useTranslation();
  const place = locate(property);
  if (!place) return null;
  return (
    <div>
      <LazyMap className={className}>
        <OwnPoint property={property} centre={place} />
      </LazyMap>
      {place.level !== 'exact' && (
        <p className="mt-3 text-sm text-ink-soft">
          <span className="font-medium text-gold-dark">{t('map.approximate')}.</span> {t(`map.approximateHint.${place.level}`)}
        </p>
      )}
    </div>
  );
}
