import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigationType } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import ImageWithFallback from '../ui/ImageWithFallback';
import { CloseIcon } from '../ui/Icons';
import { photoAlt, photoProps, sized } from '../../lib/images';
import { formatArea, formatPrice, placeLabel } from '../../utils/format';
import { COUNTRY, createMap, L, MAX_ZOOM } from './leaflet';
import { groupByPixels } from './groups';

/** Where the visitor left the map: the Back button from a listing shows the same place again. */
let lastView = null;

const isExact = (item) => item.place.level === 'exact';

function labelHtml(items, t) {
  const price = (p) => formatPrice(p.price, p.listing_type, t);
  const approx = items.some(isExact) ? '' : ' is-approx';
  if (items.length === 1) return `<span class="map-pin__label${approx}">${price(items[0])}</span>`;
  // A sale price and a monthly rent have no common minimum.
  const sameKind = items.every((p) => p.listing_type === items[0].listing_type);
  const cheapest = items.reduce((a, b) => (Number(b.price) < Number(a.price) ? b : a));
  const text = sameKind ? t('map.from', { price: price(cheapest) }) : t('map.listings');
  return `<span class="map-pin__label${approx}"><span class="map-pin__count">${items.length}</span>${text}</span>`;
}

function Approximate({ item, t }) {
  if (isExact(item)) return null;
  return <p className="text-xs text-gold-dark">{t('map.approximate')}</p>;
}

const facts = (p, t) =>
  [
    p.bedrooms != null && t('property.rooms', { count: p.bedrooms }),
    p.area_m2 != null && t('property.area', { value: formatArea(p.area_m2) }),
  ]
    .filter(Boolean)
    .join(' · ');

function Card({ item, t }) {
  return (
    <Link to={`/properties/${item.id}`} className="block">
      <ImageWithFallback
        {...photoProps(item.image, 480, '320px', 960)}
        alt={photoAlt(item.image, '', t)}
        loading="eager"
        className="aspect-[16/10]"
      />
      <div className="space-y-1 p-4">
        <p className="font-serif text-xl">{formatPrice(item.price, item.listing_type, t)}</p>
        <p className="line-clamp-2 font-medium">{item.title}</p>
        <p className="text-ink-soft">{placeLabel(item)}</p>
        <p className="text-ink-soft">{facts(item, t)}</p>
        <Approximate item={item} t={t} />
        <p className="pt-1 font-medium text-gold-dark underline underline-offset-4">{t('property.viewDetails')}</p>
      </div>
    </Link>
  );
}

function List({ items, t }) {
  return (
    <>
      <p className="border-b border-beige py-3 pr-12 pl-4 font-medium">{t('map.here', { count: items.length })}</p>
      <ul className="max-h-64 divide-y divide-beige overflow-y-auto overscroll-contain">
        {items.map((item) => (
          <li key={item.id}>
            <Link to={`/properties/${item.id}`} className="flex gap-3 px-4 py-3 transition-colors hover:bg-ivory">
              <ImageWithFallback src={sized(item.image, 160)} alt="" showLabel={false} className="h-14 w-16 shrink-0 rounded-lg" />
              <div className="min-w-0">
                <p className="font-medium">{formatPrice(item.price, item.listing_type, t)}</p>
                <p className="truncate text-ink-soft">{item.title}</p>
                <Approximate item={item} t={t} />
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * items: listings with `place` from withPlaces(). `viewKey` names the current
 * filters: when it changes, the map moves to show the new results.
 */
export default function ListingsMap({ items, viewKey }) {
  const { t } = useTranslation();
  const [cameBack] = useState(useNavigationType() === 'POP');
  const box = useRef(null);
  const [map, setMap] = useState(null);
  const [popupEl] = useState(() => document.createElement('div'));
  const [open, setOpen] = useState(null); // { at, items }
  const close = useCallback(() => setOpen(null), []);

  useEffect(() => {
    const m = createMap(box.current, t);
    L.DomEvent.disableScrollPropagation(popupEl);
    setMap(m);
    return () => {
      setMap(null);
      setOpen(null);
      m.remove();
    };
    // Not `t`: LazyMap starts a new map when the language changes. The effects
    // below must never see a map that has just been removed.
  }, [popupEl]);

  // Opened, or the filters changed: every listing must be in view.
  useEffect(() => {
    if (!map) return undefined;
    if (cameBack && lastView?.key === viewKey) map.setView(lastView.center, lastView.zoom, { animate: false });
    else {
      const bounds = items.length ? L.latLngBounds(items.map((p) => [p.place.lat, p.place.lng])) : COUNTRY;
      map.fitBounds(bounds, {
        // Half a label on every side, and the zoom buttons on the right.
        paddingTopLeft: [72, 28],
        paddingBottomRight: [112, 44],
        maxZoom: 14,
        animate: false,
      });
    }
    const remember = () => {
      lastView = { key: viewKey, center: map.getCenter(), zoom: map.getZoom() };
    };
    remember();
    map.on('moveend', remember);
    return () => map.off('moveend', remember);
  }, [map, items, viewKey, cameBack]);

  // Labels: grouped again at every zoom level.
  useEffect(() => {
    if (!map) return undefined;
    const layer = L.layerGroup().addTo(map);

    const pick = (group) => {
      const bounds = L.latLngBounds(group.items.map((p) => [p.place.lat, p.place.lng]));
      const together = bounds.getNorthEast().equals(bounds.getSouthWest());
      if (group.items.length === 1 || together || map.getZoom() >= MAX_ZOOM) {
        setOpen({ at: group.items[0].place, items: group.items });
        return;
      }
      const zoom = Math.max(map.getBoundsZoom(bounds, false, [60, 60]), map.getZoom() + 1);
      map.setView(bounds.getCenter(), Math.min(zoom, MAX_ZOOM));
    };

    const draw = () => {
      layer.clearLayers();
      for (const group of groupByPixels(items, (place) => map.project(place))) {
        const icon = L.divIcon({ className: 'map-pin', iconSize: [0, 0], html: labelHtml(group.items, t) });
        L.marker(group.items[0].place, { icon })
          .on('click', () => pick(group))
          .on('keypress', (e) => e.originalEvent.key === 'Enter' && pick(group))
          .addTo(layer);
      }
    };
    draw();
    map.on('zoomend', draw);
    return () => {
      map.off('zoomend', draw);
      layer.remove();
    };
  }, [map, items, t]);

  // New results: the listing in the card may be gone.
  useEffect(() => close, [items, close]);

  // The portal has already filled popupEl here, so Leaflet measures the real card.
  useEffect(() => {
    if (!map || !open) return undefined;
    const popup = L.popup({
      closeButton: false,
      minWidth: 236,
      maxWidth: 236,
      offset: [0, -10],
      autoPanPaddingTopLeft: [12, 12],
      autoPanPaddingBottomRight: [62, 32], // clear of the zoom buttons, even on a 360px phone
    })
      .setLatLng(open.at)
      .setContent(popupEl)
      .on('remove', () => setOpen((current) => (current === open ? null : current)));
    popup.openOn(map);
    // Leaflet's own Escape works only while the map itself has the focus.
    const onKey = (e) => e.key === 'Escape' && close();
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      popup.remove();
    };
  }, [map, open, popupEl, close]);

  return (
    <>
      <div ref={box} role="region" aria-label={t('map.title')} className="h-full w-full" />
      {open &&
        createPortal(
          <div className="relative">
            <button
              type="button"
              onClick={close}
              aria-label={t('map.close')}
              className="absolute top-1.5 right-1.5 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-surface/90 text-ink hover:bg-surface"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
            {open.items.length === 1 ? <Card item={open.items[0]} t={t} /> : <List items={open.items} t={t} />}
          </div>,
          popupEl
        )}
    </>
  );
}
