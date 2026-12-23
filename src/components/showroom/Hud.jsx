import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import ImageWithFallback from '../ui/ImageWithFallback';
import FurnitureFilters from '../interior/FurnitureFilters';
import { CloseIcon, MouseIcon, ReceiptIcon, SearchIcon, SlidersIcon } from '../ui/Icons';
import { DOOR, HALL, KIOSK, PARTITIONS, ZONE_IDS, ZONES } from './layout';
import { localized, parseMaterials } from '../../lib/furniture';
import { EMPTY_FURNITURE_FILTERS, filterFurniture, furnitureFilterCount, furnitureOptions, FURNITURE_SORTS } from '../../utils/furnitureFilters';
import { formatUzs } from '../../utils/format';
import { EASE_LUX } from '../Page';

/*
 * Overlays of the showroom: they never import three.js. They read the
 * visitor's position from the shared rig object (rig.js) every animation
 * frame, without React state.
 */

/* ---------------------------------------------------------------- keys */

export function Key({ children, wide = false }) {
  return (
    <kbd
      className={`inline-flex h-7 items-center justify-center rounded-md border border-beige-dark bg-surface px-2 font-sans text-[0.7rem] font-medium text-ink shadow-[0_1px_0_#d8ccb7] ${
        wide ? 'min-w-12' : 'min-w-7'
      }`}
    >
      {children}
    </kbd>
  );
}

/** WASD — yurish · Sichqoncha — qarash · E — ko'rish · B — savat · F — qidirish · M — xarita */
export function ControlsHint({ className = '' }) {
  const { t } = useTranslation();
  const items = [
    [
      <span key="k" className="flex gap-1">
        {['W', 'A', 'S', 'D'].map((k) => (
          <Key key={k}>{k}</Key>
        ))}
      </span>,
      t('interior.showroom.controls.walk'),
    ],
    [<Key key="k" wide>Shift</Key>, t('interior.showroom.controls.run')],
    [
      <span key="k" className="flex h-7 items-center gap-1 text-ink">
        <MouseIcon className="h-5 w-5" />
        <span className="text-[0.7rem] font-medium">{t('interior.showroom.controls.mouse')}</span>
      </span>,
      t('interior.showroom.controls.look'),
    ],
    [<Key key="k">E</Key>, t('interior.showroom.controls.inspect')],
    [<Key key="k">B</Key>, t('interior.showroom.controls.cart')],
    [<Key key="k">F</Key>, t('interior.showroom.controls.search')],
    [<Key key="k">M</Key>, t('interior.showroom.controls.map')],
  ];
  return (
    <ul className={`flex flex-wrap items-center justify-center gap-x-5 gap-y-2.5 text-xs text-ink-soft ${className}`}>
      {items.map(([keys, label], i) => (
        <li key={i} className="flex items-center gap-2">
          {keys}
          <span>— {label}</span>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------- minimap */

const PAD = 0.6;
const VIEW = `${-PAD} ${-PAD} ${HALL.w + PAD * 2} ${HALL.d + PAD * 2}`;

export function Minimap({ rig, items, zone, focusedId, onGo, onKiosk, compact = false }) {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage;
  const arrow = useRef(null);

  useEffect(() => {
    let id;
    const tick = () => {
      if (arrow.current) {
        const deg = (-rig.yaw * 180) / Math.PI;
        arrow.current.setAttribute('transform', `translate(${rig.x.toFixed(2)} ${rig.z.toFixed(2)}) rotate(${deg.toFixed(1)})`);
      }
      id = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(id);
  }, [rig]);

  return (
    <div className="tour-panel pointer-events-auto rounded-2xl p-2">
      <svg
        viewBox={VIEW}
        className={compact ? 'block w-[9.5rem]' : 'block w-[13.5rem]'}
        role="img"
        aria-label={t('interior.showroom.map.title')}
      >
        <rect x={0} y={0} width={HALL.w} height={HALL.d} rx={0.4} fill="var(--color-ivory)" stroke="var(--color-beige-dark)" strokeWidth={0.12} />
        {ZONE_IDS.map((id) => {
          const z = ZONES[id];
          return (
            <rect
              key={id}
              x={z.x0 + 0.15}
              y={z.z0 + 0.15}
              width={z.x1 - z.x0 - 0.3}
              height={z.z1 - z.z0 - 0.3}
              rx={0.3}
              fill={z.accent}
              opacity={zone === id ? 0.55 : 0.22}
            />
          );
        })}
        {PARTITIONS.map((p, i) => (
          <line key={i} x1={p.x} x2={p.x} y1={p.z0} y2={p.z1} stroke="#77726a" strokeWidth={0.14} />
        ))}
        {/* the door and the smart kiosk */}
        <line x1={DOOR.x0} x2={DOOR.x1} y1={HALL.d} y2={HALL.d} stroke="var(--color-ivory)" strokeWidth={0.3} />
        <g className={onKiosk ? 'cursor-pointer' : undefined} onClick={onKiosk}>
          <circle cx={KIOSK.x} cy={KIOSK.z} r={0.75} fill="#b8975a" opacity={0.25} />
          <rect x={KIOSK.x - 0.3} y={KIOSK.z - 0.3} width={0.6} height={0.6} rx={0.12} fill="#1f1f1f" stroke="#b8975a" strokeWidth={0.12} />
          <title>{t('interior.kiosk.title')}</title>
        </g>
        {items.map(({ key, product, place }) =>
          product ? (
            <circle
              key={key}
              cx={place.x}
              cy={place.z}
              r={focusedId === product.id ? 0.55 : 0.36}
              fill="#b8975a"
              stroke="#fff"
              strokeWidth={0.1}
              className="cursor-pointer"
              onClick={() => onGo(product)}
            >
              <title>{localized(product, 'name', lng)}</title>
            </circle>
          ) : (
            <circle key={key} cx={place.x} cy={place.z} r={0.24} fill="none" stroke="#b7ab95" strokeWidth={0.1} />
          )
        )}
        <g ref={arrow}>
          <circle r={0.9} fill="var(--color-ink)" opacity={0.08} />
          <path d="M0 -0.85 L0.55 0.55 L0 0.25 L-0.55 0.55 Z" fill="var(--color-ink)" stroke="var(--color-ivory)" strokeWidth={0.1} strokeLinejoin="round" />
        </g>
      </svg>
    </div>
  );
}

export function ZoneBadge({ zone }) {
  const { t } = useTranslation();
  const text = zone ? t(`interior.zones.${zone}`) : t('interior.showroom.aisle');
  return (
    <div className="tour-panel pointer-events-none inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs text-ink">
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: zone ? ZONES[zone].accent : '#b8975a' }} aria-hidden />
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={text}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.25, ease: EASE_LUX }}
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </div>
  );
}

/* ----------------------------------------------------------- focus card */

export function productFacts(product, t, lng) {
  const materials = parseMaterials(product.material)
    .map((m) => t(`interior.materials.${m}`, { defaultValue: m }))
    .join(', ');
  return {
    name: localized(product, 'name', lng),
    materials,
    dims: t('interior.dimensions', { w: product.width_cm, d: product.depth_cm, h: product.height_cm }),
    price: formatUzs(product.price_uzs, t),
  };
}

export function FocusCard({ product, touch, onInspect }) {
  const { t, i18n } = useTranslation();
  return (
    <AnimatePresence>
      {product && (
        <motion.div
          key={product.id}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={{ duration: 0.3, ease: EASE_LUX }}
          className="tour-panel pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-[1.25rem] p-2.5 pr-3 sm:gap-4"
        >
          <ImageWithFallback
            src={product.thumbnail_url}
            alt=""
            showLabel={false}
            className="h-16 w-16 shrink-0 rounded-xl furn-tile sm:h-[4.5rem] sm:w-[4.5rem]"
            imgClassName="object-contain p-1"
          />
          {(() => {
            const f = productFacts(product, t, i18n.resolvedLanguage);
            return (
              <div className="min-w-0 flex-1">
                <p className="truncate font-serif text-base leading-tight text-ink sm:text-lg">{f.name}</p>
                <p className="mt-0.5 text-[0.7rem] leading-snug text-muted">
                  <span className="block truncate sm:inline">{f.materials}</span>
                  <span className="hidden sm:inline"> · </span>
                  <span className="block tabular-nums sm:inline">{f.dims}</span>
                </p>
                <p className="mt-1 text-sm font-medium text-ink tabular-nums">{f.price}</p>
              </div>
            );
          })()}
          {touch ? (
            <button type="button" onClick={onInspect} className="btn btn-primary shrink-0 px-4 py-2 text-xs">
              {t('interior.showroom.inspect')}
            </button>
          ) : (
            <span className="flex shrink-0 items-center gap-1.5 text-xs text-ink-soft">
              <Key>E</Key>
              {t('interior.showroom.inspect')}
            </span>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** What the focus card says when the visitor looks at the smart kiosk. */
export function KioskCard({ show, count, total, touch, onOpen }) {
  const { t } = useTranslation();
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="kiosk"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={{ duration: 0.3, ease: EASE_LUX }}
          className="tour-panel pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-[1.25rem] p-2.5 pr-3 sm:gap-4"
        >
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-band text-gold sm:h-[4.5rem] sm:w-[4.5rem]">
            <ReceiptIcon className="h-7 w-7" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-serif text-base leading-tight text-ink sm:text-lg">{t('interior.kiosk.title')}</p>
            <p className="mt-0.5 text-[0.7rem] leading-snug text-muted">{t('interior.kiosk.subtitle')}</p>
            <p className="mt-1 text-sm font-medium text-ink tabular-nums">
              {count ? t('interior.kiosk.cartLine', { count, total: formatUzs(total, t) }) : t('interior.kiosk.cartEmpty')}
            </p>
          </div>
          {touch ? (
            <button type="button" onClick={onOpen} className="btn btn-primary shrink-0 px-4 py-2 text-xs">
              {t('interior.kiosk.open')}
            </button>
          ) : (
            <span className="flex shrink-0 items-center gap-1.5 text-xs text-ink-soft">
              <Key>E</Key>
              {t('interior.kiosk.open')}
            </span>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* --------------------------------------------------------------- search */

export function SearchPanel({ open, items, onClose, onGo }) {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage;
  const [filters, setFilters] = useState(EMPTY_FURNITURE_FILTERS);
  const [expanded, setExpanded] = useState(false);
  const input = useRef(null);

  // A fresh search every time the panel opens.
  useEffect(() => {
    if (open) return;
    setFilters(EMPTY_FURNITURE_FILTERS);
    setExpanded(false);
  }, [open]);

  const products = useMemo(() => items.filter((i) => i.product).map((i) => i.product), [items]);
  const options = useMemo(() => furnitureOptions(products), [products]);
  const results = useMemo(() => filterFurniture(products, filters, (p) => [t(`interior.zones.${p.zone}`)]), [products, filters, t]);
  const active = furnitureFilterCount(filters);
  const update = (patch) => setFilters((f) => ({ ...f, ...patch }));

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="absolute inset-0 z-50 flex items-start justify-center bg-black/25 p-3 pt-20 backdrop-blur-[2px] sm:pt-24"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onPointerDown={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={t('interior.showroom.search.title')}
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3, ease: EASE_LUX }}
            className="card-lux flex max-h-[min(34rem,calc(100dvh-7rem))] w-full max-w-lg flex-col overflow-hidden shadow-2xl"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                onClose();
              }
            }}
          >
            <div className="flex items-center gap-3 border-b border-beige px-4 py-3">
              <SearchIcon className="h-5 w-5 shrink-0 text-muted" />
              <input
                ref={input}
                autoFocus
                type="search"
                value={filters.q}
                onChange={(e) => update({ q: e.target.value })}
                onKeyDown={(e) => e.key === 'Enter' && results[0] && onGo(results[0])}
                placeholder={t('interior.showroom.search.placeholder')}
                className="min-w-0 flex-1 bg-transparent py-1.5 text-base text-ink outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
              />
              <button
                type="button"
                onClick={onClose}
                aria-label={t('interior.showroom.search.close')}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-ivory hover:text-ink"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>
            <div className="flex items-center gap-2 border-b border-beige px-4 py-2.5">
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setExpanded((v) => !v)}
                className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-3.5 text-xs font-medium transition-colors ${
                  expanded || active ? 'border-ink bg-ink text-on-ink' : 'border-beige-dark text-ink-soft hover:border-ink/50'
                }`}
              >
                <SlidersIcon className="h-4 w-4" />
                {t('catalog.filters.title')}
                {active > 0 && ` · ${active}`}
              </button>
              <select
                aria-label={t('catalog.sort.label')}
                value={filters.sort}
                onChange={(e) => update({ sort: e.target.value })}
                className="input-lux ml-auto w-auto min-w-0 px-3 py-2 text-xs"
              >
                {FURNITURE_SORTS.map((s) => (
                  <option key={s} value={s}>
                    {t(s === 'default' ? 'interior.catalog.sortDefault' : `catalog.sort.${s}`)}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex-1 overflow-y-auto">
              {expanded && (
                <div className="border-b border-beige bg-ivory/60 p-4">
                  <FurnitureFilters filters={filters} options={options} onChange={update} />
                </div>
              )}
              <ul className="p-2">
                {results.map((product) => {
                  const f = productFacts(product, t, lng);
                  return (
                    <li key={product.id}>
                      <button
                        type="button"
                        onClick={() => onGo(product)}
                        className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-ivory focus-visible:bg-ivory"
                      >
                        <ImageWithFallback
                          src={product.thumbnail_url}
                          alt=""
                          showLabel={false}
                          className="h-12 w-12 shrink-0 rounded-lg furn-tile"
                          imgClassName="object-contain p-0.5"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm text-ink">{f.name}</span>
                          <span className="block truncate text-xs text-muted">{t(`interior.zones.${product.zone}`)}</span>
                        </span>
                        <span className="shrink-0 text-xs font-medium text-ink tabular-nums">{f.price}</span>
                      </button>
                    </li>
                  );
                })}
                {results.length === 0 && <li className="px-3 py-8 text-center text-sm text-muted">{t('interior.showroom.search.empty')}</li>}
              </ul>
            </div>
            <p className="border-t border-beige px-4 py-2.5 text-[0.7rem] text-muted">{t('interior.showroom.search.hint')}</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------- joystick */

const R = 46; // knob travel, px

/** Left-thumb joystick: writes rig.joy (−1…1); pushed to the rim = walk faster. */
export function Joystick({ rig }) {
  const { t } = useTranslation();
  const knob = useRef(null);
  const state = useRef(null);

  const set = (dx, dy) => {
    const len = Math.hypot(dx, dy);
    const k = len > R ? R / len : 1;
    const x = dx * k;
    const y = dy * k;
    if (knob.current) knob.current.style.transform = `translate(${x}px, ${y}px)`;
    rig.joy.x = x / R;
    rig.joy.y = -y / R;
    rig.keys.run = len > R * 1.25;
  };

  const end = (e) => {
    if (state.current?.id !== e.pointerId) return;
    state.current = null;
    set(0, 0);
    rig.keys.run = false;
  };

  return (
    <div
      role="presentation"
      aria-label={t('interior.showroom.controls.walk')}
      className="pointer-events-auto relative flex h-32 w-32 touch-none items-center justify-center rounded-full border border-white/70 bg-white/35 backdrop-blur-md"
      onPointerDown={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        state.current = { id: e.pointerId, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
        e.currentTarget.setPointerCapture(e.pointerId);
        set(e.clientX - state.current.cx, e.clientY - state.current.cy);
      }}
      onPointerMove={(e) => {
        if (state.current?.id !== e.pointerId) return;
        set(e.clientX - state.current.cx, e.clientY - state.current.cy);
      }}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <span
        ref={knob}
        className="h-14 w-14 rounded-full border border-beige bg-surface shadow-[0_10px_24px_-12px_rgb(31_31_31/0.5)] transition-transform duration-75"
      />
    </div>
  );
}
