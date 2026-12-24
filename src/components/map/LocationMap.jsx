import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { createMap, L, pinIcon } from './leaflet';

const RADIUS = { district: 1800, city: 4000 }; // metres

/** One place: a pin where it is marked, a wide circle where only the district or city is known. */
export default function LocationMap({ lat, lng, level }) {
  const { t } = useTranslation();
  const box = useRef(null);

  useEffect(() => {
    // The page scrolls over this small map: the wheel and one finger belong to the page.
    const map = createMap(box.current, t, { scrollWheelZoom: false, dragging: !L.Browser.mobile });
    if (level === 'exact') {
      map.setView([lat, lng], 15);
      L.marker([lat, lng], { icon: pinIcon(), interactive: false, keyboard: false }).addTo(map);
    } else {
      const area = L.latLng(lat, lng).toBounds(RADIUS[level] * 2);
      map.fitBounds(area, { padding: [16, 16] });
      L.circle([lat, lng], { radius: RADIUS[level], className: 'map-area', weight: 1.5, dashArray: '6 6', fillOpacity: 0.18, interactive: false }).addTo(map);
    }
    return () => map.remove();
  }, [lat, lng, level, t]);

  return <div ref={box} role="region" aria-label={t('map.title')} className="h-full w-full" />;
}
