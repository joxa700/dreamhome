import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { roundCoord } from '../../utils/geo';
import { COUNTRY, createMap, L, pinIcon } from './leaflet';

const ZOOM = { district: 13, city: 12 };

/**
 * Click (or tap) puts the pin, dragging moves it.
 * value: { lat, lng } | null; near: locate() of the typed city and district, where an empty map opens.
 */
export default function LocationPicker({ value, near, onChange }) {
  const { t } = useTranslation();
  const box = useRef(null);
  const [map, setMap] = useState(null);
  const change = useRef(onChange);
  useEffect(() => {
    change.current = onChange;
  }, [onChange]);

  useEffect(() => {
    const m = createMap(box.current, t);
    m.fitBounds(COUNTRY);
    m.on('click', (e) => change.current({ lat: roundCoord(e.latlng.lat), lng: roundCoord(e.latlng.lng) }));
    setMap(m);
    return () => {
      setMap(null);
      m.remove();
    };
    // Not `t`: LazyMap starts a new map when the language changes.
  }, []);

  const { lat, lng } = value ?? {};
  useEffect(() => {
    if (!map || lat == null) return undefined;
    const marker = L.marker([lat, lng], { icon: pinIcon(), draggable: true, keyboard: false })
      .on('dragend', (e) => {
        const at = e.target.getLatLng();
        change.current({ lat: roundCoord(at.lat), lng: roundCoord(at.lng) });
      })
      .addTo(map);
    // A saved place opens close up; a pin just put is already in view.
    if (!map.getBounds().contains([lat, lng]) || map.getZoom() < 10) map.setView([lat, lng], 15);
    return () => marker.remove();
  }, [map, lat, lng]);

  // No pin yet: follow the city and district typed above.
  const marked = lat != null;
  const { lat: nearLat, lng: nearLng, level } = near ?? {};
  useEffect(() => {
    if (map && !marked && nearLat != null) map.setView([nearLat, nearLng], ZOOM[level]);
  }, [map, marked, nearLat, nearLng, level]);

  return <div ref={box} role="region" aria-label={t('map.title')} className="map-picker h-full w-full" />;
}
