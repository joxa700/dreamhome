import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { BoltIcon, ChevronDownIcon, CloseIcon, DropIcon, FlameIcon, PipeIcon, RulerIcon } from '../../ui/Icons';
import { formatArea } from '../../../utils/format';
import { COLORS, ITEMS, LAYERS, LEGEND, itemById, metres } from './model';

/*
 * Controls of "Texnik ko'rinish", without three.js: layer switches, colour
 * key, the notice that this is a sample, and the card of the chosen element.
 * On a wide screen the switches stand on the left and the card on the right;
 * on a phone everything stacks above the bottom bar, so nothing overlaps.
 */

const ICONS = { water: DropIcon, sewer: PipeIcon, electric: BoltIcon, heating: FlameIcon, dims: RulerIcon };
const SHAPES = { line: 'h-[3px] w-4 rounded-full', thick: 'h-1.5 w-4 rounded-full', square: 'h-3 w-3 rounded-[3px]', dot: 'h-3 w-3 rounded-full' };

function Swatch({ color, shape = 'line' }) {
  // Ink and the pale fixtures would vanish on one of the two themes: they get a hairline or the text colour.
  const style = color === 'dims' ? { backgroundColor: 'currentColor' } : { backgroundColor: COLORS[color] };
  return <span aria-hidden style={style} className={`shrink-0 ${SHAPES[shape]} ${shape === 'square' || shape === 'dot' ? 'ring-1 ring-ink/25' : ''}`} />;
}

const cableTotal = ITEMS.filter((i) => i.type === 'run' && i.layer === 'electric').reduce((s, i) => s + i.length, 0);

/** Title, subtitle and rows of the card. */
function describe(item, t) {
  const x = (key, params) => t(`tour.xray.${key}`, params);
  const m = (v) => `${metres(v)} ${x('unit')}`;
  const [low, high] = item.heights;
  const height = metres(low) === metres(high) ? m(low) : `${metres(low)}–${m(high)}`;
  const rooms = item.rooms.map((r) => t(`tour.rooms.${r}`)).join(', ');
  const where = [x(item.rooms.length > 1 ? 'fields.rooms' : 'fields.room'), rooms];
  const f = (key, value) => [x(`fields.${key}`), value];

  switch (item.type) {
    case 'run':
      return {
        title: x(`${item.riser ? 'risers' : 'items'}.${item.kind}`),
        sub: item.to && x(`targets.${item.to}`),
        rows: [f('length', m(item.length)), f('height', height), item.diameter && f('diameter', `Ø ${item.diameter} mm`), item.slope && f('slope', `${item.slope}%`), where],
      };
    case 'radiator':
      return { title: x('items.radiator'), rows: [f('length', m(item.length)), f('height', height), where] };
    case 'panel':
      return { title: x('items.panel'), rows: [f('cables', m(cableTotal)), f('height', height), where] };
    case 'size': {
      const { size } = item;
      return {
        title: x('items.size'),
        sub: rooms,
        rows: [
          item.side !== 'height' && f('wall', m(item.length)),
          item.side !== 'height' && f('clear', m(item.clear)),
          f('ceiling', m(size.height)),
          f('area', `${metres(size.width)} × ${metres(size.depth)} = ${t('tour.area', { value: formatArea(size.area) })}`),
        ],
      };
    }
    case 'opening':
      return { title: x(`items.${item.kind}`), rows: [f('width', m(item.width)), f('tall', m(item.height)), low > 0 && f('height', height), where] };
    default: // socket, switch, light
      return {
        title: x(`items.${item.type === 'light' ? 'lamp' : item.type}`),
        sub: item.use && x(`targets.${item.use}`),
        rows: [f('cable', m(item.cable)), f('height', height), where],
      };
  }
}

const KIND_COLOR = { power: 'cable', light: 'cable', feed: 'cable' };
const colorOf = (item) => (item.layer === 'dims' ? 'dims' : item.type === 'light' ? 'light' : (KIND_COLOR[item.kind] ?? item.kind));

function InfoCard({ item, onClose }) {
  const { t } = useTranslation();
  const { title, sub, rows } = describe(item, t);
  return (
    <div role="status" className="tour-panel w-full rounded-[1.25rem] p-3.5 sm:p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-medium text-ink">
            <Swatch color={colorOf(item)} shape={item.type === 'run' || item.layer === 'dims' ? 'thick' : 'square'} />
            {title}
          </p>
          {sub && <p className="mt-0.5 text-xs text-ink-soft">{sub}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('tour.xray.close')}
          className="-mt-2 -mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors hover:text-ink"
        >
          <CloseIcon className="h-4 w-4" />
        </button>
      </div>
      <dl className="mt-1.5 space-y-1 text-xs">
        {rows.filter(Boolean).map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt className="shrink-0 text-muted">{label}</dt>
            <dd className="text-right font-medium text-ink tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function LegendRows({ layer }) {
  const { t } = useTranslation();
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[0.7rem] text-ink-soft">
      {LEGEND[layer].map(([color, shape]) => (
        <li key={color} className="flex items-center gap-1.5">
          <Swatch color={color} shape={shape} />
          {t(`tour.xray.colors.${color}`)}
        </li>
      ))}
    </ul>
  );
}

/** Wide screens: one column with switches and the key under each of them. */
function SidePanel({ layers, onToggle }) {
  const { t } = useTranslation();
  return (
    <section aria-label={t('tour.xray.layersLabel')} className="tour-panel pointer-events-auto w-64 rounded-[1.25rem] p-2">
      {LAYERS.map((l) => {
        const Icon = ICONS[l];
        return (
          <div key={l} className="rounded-xl px-2.5 py-1">
            <button type="button" role="switch" aria-checked={layers[l]} onClick={() => onToggle(l)} className="flex min-h-9 w-full items-center gap-2.5 text-left text-sm text-ink">
              <Icon className={`h-4 w-4 ${layers[l] ? 'text-gold-dark' : 'text-muted'}`} />
              <span className="flex-1">{t(`tour.xray.layers.${l}`)}</span>
              <span className={`relative h-5 w-9 rounded-full transition-colors duration-200 ${layers[l] ? 'bg-ink' : 'bg-muted/55'}`}>
                <span className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-surface transition-transform duration-200 ${layers[l] ? 'translate-x-4' : ''}`} />
              </span>
            </button>
            <div className={`pb-1.5 pl-6.5 transition-opacity duration-200 ${layers[l] ? '' : 'opacity-45'}`}>
              <LegendRows layer={l} />
            </div>
          </div>
        );
      })}
    </section>
  );
}

/** Phones and tablets: five tiles in a row, each with its colours. */
function Dock({ layers, onToggle }) {
  const { t } = useTranslation();
  return (
    <section aria-label={t('tour.xray.layersLabel')} className="tour-panel pointer-events-auto grid w-full max-w-md grid-cols-5 gap-1 rounded-[1.25rem] p-1.5">
      {LAYERS.map((l) => {
        const Icon = ICONS[l];
        return (
          <button
            key={l}
            type="button"
            role="switch"
            aria-checked={layers[l]}
            onClick={() => onToggle(l)}
            className={`flex min-h-13 min-w-0 flex-col items-center justify-center gap-1 rounded-xl transition-colors duration-200 ${layers[l] ? 'bg-ink text-on-ink' : 'text-ink-soft'}`}
          >
            <Icon className="h-4 w-4" />
            <span className="max-w-full truncate text-[0.62rem] leading-tight max-[389px]:tracking-[-0.04em]">{t(`tour.xray.layers.${l}`)}</span>
            <span className="flex gap-0.5" aria-hidden>
              {LEGEND[l].slice(0, 2).map(([color]) => (
                <span key={color} style={{ backgroundColor: color === 'dims' ? 'currentColor' : COLORS[color] }} className="h-[3px] w-3 rounded-full" />
              ))}
            </span>
          </button>
        );
      })}
    </section>
  );
}

const pop = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: 8 }, transition: { duration: 0.2 } };

/** A phone on its side: a small block of tiles, so the scene keeps the little height there is. */
function Block({ layers, onToggle, legend, onLegend }) {
  const { t } = useTranslation();
  const tile = 'flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-[0.85rem] text-[0.65rem] leading-tight transition-colors duration-200';
  return (
    <section aria-label={t('tour.xray.layersLabel')} className="tour-panel pointer-events-auto grid w-44 grid-cols-2 gap-1 rounded-[1.1rem] p-1">
      {LAYERS.map((l) => {
        const Icon = ICONS[l];
        return (
          <button key={l} type="button" role="switch" aria-checked={layers[l]} onClick={() => onToggle(l)} className={`${tile} ${layers[l] ? 'bg-ink text-on-ink' : 'text-ink-soft'}`}>
            <Icon className="h-4 w-4" />
            <span className="max-w-full truncate">{t(`tour.xray.layers.${l}`)}</span>
          </button>
        );
      })}
      <button type="button" aria-expanded={legend} onClick={onLegend} className={`${tile} border border-beige px-1 text-center font-medium text-ink`}>
        {t('tour.xray.legend')}
      </button>
    </section>
  );
}

function LegendButton({ open, onClick, className }) {
  const { t } = useTranslation();
  return (
    <button type="button" aria-expanded={open} onClick={onClick} className={`pointer-events-auto flex shrink-0 items-center gap-1 rounded-xl font-medium text-ink min-h-9 ${className}`}>
      {t('tour.xray.legend')}
      <ChevronDownIcon className={`h-3.5 w-3.5 transition-transform duration-200 ${open ? '' : 'rotate-180'}`} />
    </button>
  );
}

/** `layout`: 'wide' (side panel and card), 'short' (block of tiles and card) or 'tall' (stacked above the bottom bar). */
export default function XrayPanel({ layers, onToggle, selected, onClose, layout }) {
  const { t } = useTranslation();
  const [legend, setLegend] = useState(false);
  const item = selected ? itemById[selected] : null;
  const notice = <span>{t('tour.xray.disclaimer')}</span>;

  const toggleLegend = () => {
    onClose();
    setLegend(item ? true : !legend);
  };
  const legendCard = (
    <div className="space-y-2">
      {LAYERS.map((l) => (
        <LegendRows key={l} layer={l} />
      ))}
    </div>
  );

  if (layout === 'short') {
    return (
      <>
        <div className="fixed top-[5.4rem] left-5">
          <Block layers={layers} onToggle={onToggle} legend={legend && !item} onLegend={toggleLegend} />
        </div>
        <div className="pointer-events-auto fixed top-[5.4rem] right-5 max-h-[calc(100dvh-13rem)] w-60 overflow-y-auto rounded-[1.25rem]">
          <AnimatePresence mode="wait">
            {item ? (
              <motion.div key={item.id} {...pop}><InfoCard item={item} onClose={onClose} /></motion.div>
            ) : (
              legend && <motion.div key="legend" {...pop} className="tour-panel rounded-[1.25rem] p-3">{legendCard}</motion.div>
            )}
          </AnimatePresence>
        </div>
        <p className="tour-panel rounded-full px-4 py-1 text-center text-[0.7rem] text-ink-soft">{notice}</p>
      </>
    );
  }
  if (layout === 'wide') {
    return (
      <>
        <div className="fixed top-24 left-5 max-h-[calc(100dvh-13rem)] overflow-y-auto rounded-[1.25rem]">
          <SidePanel layers={layers} onToggle={onToggle} />
        </div>
        <div className="pointer-events-auto fixed top-24 right-5 w-80">
          <AnimatePresence mode="wait">{item && <motion.div key={item.id} {...pop}><InfoCard item={item} onClose={onClose} /></motion.div>}</AnimatePresence>
        </div>
        <p className="tour-panel rounded-full px-4 py-1.5 text-center text-xs text-ink-soft">{notice}</p>
      </>
    );
  }
  return (
    <>
      <AnimatePresence mode="popLayout">
        {item ? (
          <motion.div key={item.id} {...pop} className="pointer-events-auto w-full max-w-md">
            <InfoCard item={item} onClose={onClose} />
          </motion.div>
        ) : (
          legend && (
            <motion.div key="legend" {...pop} className="tour-panel pointer-events-auto max-h-[34dvh] w-full max-w-md overflow-y-auto rounded-[1.25rem] p-3.5">
              {legendCard}
            </motion.div>
          )
        )}
      </AnimatePresence>
      <Dock layers={layers} onToggle={onToggle} />
      <div className="tour-panel flex w-full max-w-md items-center gap-2 rounded-2xl py-1 pr-1 pl-3.5 text-[0.7rem] leading-snug text-ink-soft">
        <p className="min-w-0 flex-1">{notice}</p>
        <LegendButton open={legend && !item} onClick={toggleLegend} className="px-2" />
      </div>
    </>
  );
}
