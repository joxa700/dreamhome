import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './map.css';
import { COORD_LIMITS } from '../../utils/geo';

/*
 * The only file (with its users in this folder) that imports Leaflet: it is
 * reached through React.lazy, so the main bundle never carries it.
 *
 * Tiles: tile.openstreetmap.org is a free service without any guarantee, and
 * its usage policy asks that the address can be changed. VITE_MAP_TILE_URL
 * (and VITE_MAP_TILE_CREDIT, the provider's own credit) switch the provider.
 * The policy also forbids prefetching tiles and hiding the attribution.
 */
const TILE_URL = import.meta.env.VITE_MAP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_CREDIT = import.meta.env.VITE_MAP_TILE_CREDIT || '';

export const MAX_ZOOM = 19;

const { latitude: LAT, longitude: LNG } = COORD_LIMITS;
/** The country, for a map that has nothing else to show. */
export const COUNTRY = L.latLngBounds([37.1, 56], [45.6, 73.2]);

const link = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;

/** A Leaflet map with the site's controls. Call .remove() when done. */
export function createMap(el, t, options) {
  const map = L.map(el, {
    zoomControl: false,
    attributionControl: false,
    minZoom: 5,
    maxZoom: MAX_ZOOM,
    maxBounds: L.latLngBounds([LAT[0], LNG[0]], [LAT[1], LNG[1]]).pad(0.4),
    ...options,
  });
  L.control.zoom({ position: 'topright', zoomInTitle: t('map.zoomIn'), zoomOutTitle: t('map.zoomOut') }).addTo(map);
  // Always visible (the licence asks for it), and bottom left: the assistant's button floats over the bottom right corner of the screen.
  L.control
    .attribution({ position: 'bottomleft', prefix: false })
    .addAttribution(`© ${link('https://www.openstreetmap.org/copyright', 'OpenStreetMap')} contributors`)
    .addAttribution(link('https://www.openstreetmap.org/fixthemap', t('map.report')))
    .addTo(map);
  if (TILE_CREDIT) map.attributionControl?.addAttribution(TILE_CREDIT);
  L.tileLayer(TILE_URL, { maxZoom: MAX_ZOOM }).addTo(map);

  const resize = new ResizeObserver(() => map.invalidateSize({ animate: false }));
  resize.observe(el);
  map.on('unload', () => resize.disconnect());
  return map;
}

/** The pin of one place; an approximate one has the dashed edge of the price labels. */
export const pinIcon = ({ approximate = false } = {}) =>
  L.divIcon({
    className: approximate ? 'map-pin is-approx' : 'map-pin',
    iconSize: [0, 0],
    html: '<svg class="map-pin__drop" viewBox="0 0 32 42" aria-hidden="true"><path d="M16 1C7.7 1 1 7.6 1 15.8 1 27 16 41 16 41s15-14 15-25.2C31 7.6 24.3 1 16 1z"/><circle cx="16" cy="15.5" r="5.5"/></svg>',
  });

export { L };
