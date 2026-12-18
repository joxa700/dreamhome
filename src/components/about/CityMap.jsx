import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { EASE_LUX } from '../Page';
import { ArrowRightIcon, PinIcon } from '../ui/Icons';
import { EMPTY_FILTERS, toSearchParams } from '../../utils/propertyFilters';

/*
 * A schematic outline of Uzbekistan, drawn from a few dozen border points
 * (lon, lat) with a simple equirectangular projection. No map API, no tiles.
 */
const BORDER = [
  [56.0, 45.0], [57.4, 45.4], [58.6, 45.6], [59.3, 45.1], [60.2, 44.8], [61.1, 44.4],
  [62.0, 43.5], [63.3, 43.6], [64.5, 43.7], [65.3, 43.4], [65.8, 42.9], [66.1, 42.1],
  [66.6, 41.95], [66.7, 41.2], [67.9, 41.1], [68.4, 40.6], [69.0, 40.9], [69.4, 41.5],
  [70.0, 41.6], [70.5, 42.0], [71.0, 42.25], [70.6, 41.5], [71.2, 41.15], [71.8, 41.4],
  [72.3, 41.0], [73.1, 40.85], [72.8, 40.55], [72.3, 40.35], [71.6, 40.2], [70.9, 40.25],
  [70.4, 40.9], [69.9, 40.75], [69.3, 40.25], [68.7, 39.95], [68.5, 39.5], [67.5, 39.5],
  [67.6, 39.05], [68.2, 38.85], [68.35, 38.2], [67.8, 37.6], [67.3, 37.2], [66.6, 37.4],
  [66.5, 38.0], [65.6, 38.3], [64.5, 38.85], [64.0, 39.3], [63.4, 39.6], [62.4, 40.1],
  [62.0, 40.7], [61.3, 41.15], [60.4, 41.25], [60.1, 41.8], [59.6, 42.15], [58.7, 42.35],
  [58.2, 42.5], [57.7, 42.15], [57.0, 41.35], [56.0, 41.3],
];

const LON0 = 55.5;
const LAT0 = 46.1;
const KX = 52 * Math.cos((41 * Math.PI) / 180); // shrink longitude at ~41°N
const KY = 52;
const project = ([lon, lat]) => [(lon - LON0) * KX, (LAT0 - lat) * KY];

const WIDTH = Math.round((73.6 - LON0) * KX);
const HEIGHT = Math.round((LAT0 - 36.8) * KY);
/** Closed Catmull-Rom spline through the border points, as cubic Béziers. */
function smoothPath(points, tension = 0.35) {
  const pts = points.map(project);
  const n = pts.length;
  const f = (v) => v.toFixed(1);
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [pts[(i - 1 + n) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]];
    const c1 = [p1[0] + ((p2[0] - p0[0]) * tension) / 3, p1[1] + ((p2[1] - p0[1]) * tension) / 3];
    const c2 = [p2[0] - ((p3[0] - p1[0]) * tension) / 3, p2[1] - ((p3[1] - p1[1]) * tension) / 3];
    d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return `${d}Z`;
}
const OUTLINE = smoothPath(BORDER);

/** `city` is the value stored in properties.city. */
export const MAP_CITIES = [
  { city: 'Toshkent', at: [69.24, 41.31], label: 'right' },
  { city: 'Samarqand', at: [66.96, 39.65], label: 'right' },
  { city: 'Buxoro', at: [64.42, 39.77], label: 'left' },
];

const cityUrl = (city) => `/properties?${toSearchParams({ ...EMPTY_FILTERS, city })}`;

export default function CityMap({ counts }) {
  const { t } = useTranslation();
  const [hover, setHover] = useState(null);
  const countLabel = (city) => (counts ? t('common.listings', { count: counts[city] ?? 0 }) : '…');

  return (
    <section className="container-lux py-20 sm:py-28">
      <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.5fr] lg:gap-16">
        <div>
          <p className="eyebrow">{t('about.map.eyebrow')}</p>
          <h2 className="mt-3 text-3xl sm:text-5xl">{t('about.map.title')}</h2>
          <p className="mt-5 max-w-md leading-relaxed text-ink-soft">{t('about.map.text')}</p>

          <ul className="mt-10 divide-y divide-beige border-y border-beige">
            {MAP_CITIES.map(({ city }) => (
              <li key={city}>
                <Link
                  to={cityUrl(city)}
                  onMouseEnter={() => setHover(city)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(city)}
                  onBlur={() => setHover(null)}
                  className="group flex min-h-14 items-center justify-between gap-4 py-3"
                >
                  <span className="flex items-center gap-3">
                    <PinIcon className="h-5 w-5 text-gold" />
                    <span className="font-serif text-xl transition-colors group-hover:text-gold-dark">
                      {t(`about.map.cities.${city}`)}
                    </span>
                  </span>
                  <span className="flex items-center gap-3 text-sm text-ink-soft">
                    {countLabel(city)}
                    <ArrowRightIcon className="h-4 w-4 text-muted transition-transform duration-300 group-hover:translate-x-1 group-hover:text-ink" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-[1.25rem] bg-beige/40 p-4 sm:p-8">
          <div className="relative">
          <svg
            viewBox={`-10 -10 ${WIDTH + 20} ${HEIGHT + 20}`}
            className="h-auto w-full"
            role="img"
            aria-label={t('about.map.aria')}
          >
            <path d={OUTLINE} fill="var(--color-surface)" stroke="var(--color-beige-dark)" strokeWidth="2" strokeLinejoin="round" />
            {MAP_CITIES.map(({ city, at, label }) => {
              const [x, y] = project(at);
              const on = hover === city;
              return (
                <Link
                  key={city}
                  to={cityUrl(city)}
                  aria-label={`${t(`about.map.cities.${city}`)} — ${countLabel(city)}`}
                  onMouseEnter={() => setHover(city)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(city)}
                  onBlur={() => setHover(null)}
                  className="outline-none"
                >
                  {/* generous invisible hit area */}
                  <circle cx={x} cy={y} r="28" fill="transparent" />
                  <circle
                    cx={x}
                    cy={y}
                    r={on ? 16 : 11}
                    fill="var(--color-gold)"
                    opacity="0.18"
                    style={{ transition: 'r 0.35s var(--ease-lux)' }}
                  />
                  <circle cx={x} cy={y} r="7" fill={on ? 'var(--color-ink)' : 'var(--color-gold-dark)'} />
                  <text
                    x={label === 'left' ? x - 16 : x + 16}
                    y={y + 5}
                    textAnchor={label === 'left' ? 'end' : 'start'}
                    className="font-serif max-sm:hidden"
                    fontSize="18"
                    fill="var(--color-ink)"
                    stroke="var(--color-surface)"
                    strokeWidth="5"
                    strokeLinejoin="round"
                    paintOrder="stroke"
                  >
                    {t(`about.map.cities.${city}`)}
                  </text>
                </Link>
              );
            })}
          </svg>

          <AnimatePresence>
            {hover && (
              <motion.div
                key={hover}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.25, ease: EASE_LUX }}
                className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-xl bg-band px-4 py-2.5 text-white shadow-lg"
                style={(() => {
                  const [x, y] = project(MAP_CITIES.find((c) => c.city === hover).at);
                  return {
                    left: `${((x + 10) / (WIDTH + 20)) * 100}%`,
                    top: `calc(${((y + 10) / (HEIGHT + 20)) * 100}% - 1.25rem)`,
                  };
                })()}
              >
                <p className="text-sm font-medium whitespace-nowrap">{t(`about.map.cities.${hover}`)}</p>
                <p className="text-xs whitespace-nowrap text-white/70">{countLabel(hover)}</p>
              </motion.div>
            )}
          </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
