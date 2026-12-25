import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { TourLoader } from '../components/tour/TourLoader';
import { ROOMS, TOTAL_AREA, roomArea } from '../components/tour/floorplan';
import { initialQuality, saveQuality, savedQuality } from '../components/tour/quality';
import { BoltIcon, ChevronLeftIcon, CubeIcon, DiamondIcon, EyeIcon, MoonIcon, PlanIcon, SunIcon, XrayIcon } from '../components/ui/Icons';
import { useSceneRecovery } from '../hooks/useSceneRecovery';
import { fetchProperty } from '../lib/properties';
import { hasWebGL } from '../lib/webgl';
import { formatArea } from '../utils/format';

/*
 * /properties/:id/tour — full-screen 3D tour. This file is small; the scene
 * (three.js, @react-three/*) is a separate chunk loaded below.
 */
const loadScene = () => import('../components/tour/TourCanvas');
const TourCanvas = lazy(loadScene);
export const preloadScene = loadScene;
// "Texnik ko'rinish": its controls and data load when it is first switched on.
const XrayPanel = lazy(() => import('../components/tour/xray/XrayPanel'));
const XRAY_LAYERS = { water: true, sewer: true, electric: true, heating: true, dims: false };

function useMedia(query) {
  const [match, setMatch] = useState(() => window.matchMedia?.(query).matches ?? false);
  useEffect(() => {
    const list = window.matchMedia?.(query);
    if (!list) return undefined;
    const update = () => setMatch(list.matches);
    update();
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  }, [query]);
  return match;
}

class SceneBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    return this.state.error ? this.props.fallback : this.props.children;
  }
}

function TourMessage({ title, text, children }) {
  const { t } = useTranslation();
  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center bg-ivory px-6 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full border border-beige-dark text-gold-dark">
        <CubeIcon className="h-7 w-7" />
      </span>
      <p className="eyebrow mt-8">{t('tour.eyebrow')}</p>
      <h1 className="mt-3 max-w-xl text-3xl leading-tight sm:text-4xl">{title}</h1>
      <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-soft">{text}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">{children}</div>
    </div>
  );
}

function Segmented({ label, options, value, onChange, compact = false }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex shrink-0 rounded-full bg-ivory/80 p-1">
      {options.map(({ key, text, icon: Icon }) => (
        <button
          key={key}
          type="button"
          role="radio"
          aria-checked={value === key}
          onClick={() => onChange(key)}
          className={`flex min-h-10 items-center justify-center gap-2 rounded-full px-3.5 text-xs font-medium transition-colors duration-200 sm:px-4 ${
            value === key ? 'bg-ink text-on-ink' : 'text-ink-soft hover:text-ink'
          } ${compact ? '' : 'flex-1 sm:flex-none'}`}
        >
          {Icon && <Icon className="h-4 w-4" />}
          <span className={compact ? 'sr-only sm:not-sr-only' : ''}>{text}</span>
        </button>
      ))}
    </div>
  );
}

export default function PropertyTour() {
  const { id } = useParams();
  const { t } = useTranslation();
  const [property, setProperty] = useState(undefined); // undefined = loading, null = not found
  const [failed, setFailed] = useState(false);
  const [mode, setMode] = useState('plan');
  const [room, setRoom] = useState('living');
  const [night, setNight] = useState(false);
  const [quality, setQuality] = useState(initialQuality);
  const [manualQuality, setManualQuality] = useState(() => Boolean(savedQuality()));
  const [ready, setReady] = useState(false);
  const [hintFor, setHintFor] = useState(null); // which mode's hint is showing; 'lowered' = switched to "medium" by itself
  const [seenHints, setSeenHints] = useState(() => new Set());

  const webgl = useMemo(hasWebGL, []);
  const reducedMotion = useMedia('(prefers-reduced-motion: reduce)');
  const wide = useMedia('(min-width: 1024px) and (min-height: 640px)');
  const short = useMedia('(min-width: 640px) and (max-height: 639px)');
  const [xrayOn, setXrayOn] = useState(false);
  const [layers, setLayers] = useState(XRAY_LAYERS);
  const [selected, setSelected] = useState(null); // id of an item of xray/model.js
  const panel = useRef(null); // bottom bar: the plan moves up out of its way
  const unselect = useCallback(() => setSelected(null), []);

  useEffect(() => {
    let alive = true;
    fetchProperty(id)
      .then((p) => alive && setProperty(p))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [id]);

  useEffect(() => {
    const prev = document.title;
    if (property) document.title = `${t('tour.eyebrow')} — ${property.title} — ${t('app.name')}`;
    return () => {
      document.title = prev;
    };
  }, [property, t]);

  // One hint per mode, shown once and dismissed by the first touch or after a few seconds.
  const hint = xrayOn ? 'xray' : mode;
  useEffect(() => {
    if (!ready || seenHints.has(hint)) return;
    setHintFor(hint);
    setSeenHints((s) => new Set(s).add(hint));
  }, [ready, hint, seenHints]);
  useEffect(() => {
    if (!hintFor) return undefined;
    const timer = setTimeout(() => setHintFor(null), 6000);
    return () => clearTimeout(timer);
  }, [hintFor]);

  const enterRoom = useCallback((roomId) => {
    setRoom(roomId);
    setMode('inside');
  }, []);

  // Esc closes the technical card first, then leaves the room.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (selected) setSelected(null);
      else setMode('plan');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected]);

  const toggleXray = () => {
    setXrayOn((v) => !v);
    setSelected(null);
  };
  const toggleLayer = (layer) => {
    setLayers((l) => ({ ...l, [layer]: !l[layer] }));
    setSelected(null);
  };

  const roomLabel = useCallback((rid) => t(`tour.rooms.${rid}`), [t]);
  const goLabel = useCallback((rid) => t('tour.goTo', { room: t(`tour.rooms.${rid}`) }), [t]);
  const xray = useMemo(
    () => ({ on: xrayOn, layers, selected, onSelect: setSelected, unit: t('tour.xray.unit'), panel }),
    [xrayOn, layers, selected, t]
  );
  // Auto quality: a device that cannot hold ~26 fps on "high" steps down, unless the visitor chose.
  const onSlow = useCallback(() => {
    if (!manualQuality) setQuality((q) => (q === 'high' ? 'medium' : q));
  }, [manualQuality]);

  // Lost graphics or a frozen scene: back on "medium", and the visitor is told once the scene is there.
  const lowered = useRef(false);
  const onLowered = useCallback((reason) => {
    if (reason === 'stall') setHintFor('lowered');
    else lowered.current = true;
  }, []);
  const { sceneKey, status, onLost, onStall } = useSceneRecovery({ quality, setQuality, onLowered });
  const onReady = useCallback(() => {
    setReady(true);
    if (lowered.current) setHintFor('lowered');
    lowered.current = false;
  }, []);

  const backToListing = (
    <Link to={`/properties/${id}`} className="btn btn-primary">
      <ChevronLeftIcon className="h-4 w-4" />
      {t('tour.back')}
    </Link>
  );

  if (failed) {
    return (
      <TourMessage title={t('tour.error.title')} text={t('tour.error.text')}>
        <button type="button" onClick={() => window.location.reload()} className="btn btn-primary">
          {t('tour.error.retry')}
        </button>
      </TourMessage>
    );
  }
  if (property === undefined) return <TourLoader />;
  if (property === null || !property.has_3d_tour) {
    return (
      <TourMessage title={t('tour.unavailable.title')} text={t('tour.unavailable.text')}>
        {property ? (
          backToListing
        ) : (
          <Link to="/properties" className="btn btn-primary">
            {t('detail.back')}
          </Link>
        )}
      </TourMessage>
    );
  }
  if (!webgl) {
    return (
      <TourMessage title={t('tour.noWebgl.title')} text={t('tour.noWebgl.text')}>
        {backToListing}
      </TourMessage>
    );
  }

  if (status === 'failed') {
    return (
      <TourMessage title={t('tour.lost.title')} text={t('tour.lost.text')}>
        <button type="button" onClick={() => window.location.reload()} className="btn btn-primary">
          {t('tour.error.retry')}
        </button>
        {backToListing}
      </TourMessage>
    );
  }

  const p = property;
  const subtitle = t('tour.totalArea', {
    rooms: p.bedrooms ?? 3,
    value: formatArea(p.area_m2 ?? TOTAL_AREA),
  });

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#e6e0d5]" onPointerDown={() => hintFor && setHintFor(null)}>
      <SceneBoundary
        fallback={
          <TourMessage title={t('tour.error.title')} text={t('tour.error.text')}>
            <button type="button" onClick={() => window.location.reload()} className="btn btn-primary">
              {t('tour.error.retry')}
            </button>
            {backToListing}
          </TourMessage>
        }
      >
        <Suspense fallback={<TourLoader title={p.title} />}>
          {status === 'recovering' ? (
            <TourLoader title={p.title} />
          ) : (
            <TourCanvas
              key={sceneKey}
              mode={mode}
              room={room}
              night={night}
              quality={quality}
              reducedMotion={reducedMotion}
              roomLabel={roomLabel}
              goLabel={goLabel}
              onEnterRoom={enterRoom}
              onReady={onReady}
              onSlow={onSlow}
              onLost={onLost}
              onStall={onStall}
              title={p.title}
              xray={xray}
            />
          )}
        </Suspense>
      </SceneBoundary>

      {/* Top bar */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start justify-between gap-3 p-3 sm:p-5">
        <div className="tour-panel pointer-events-auto flex min-w-0 items-center gap-3 rounded-full py-1.5 pr-5 pl-1.5">
          <Link
            to={`/properties/${id}`}
            aria-label={t('tour.back')}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink text-on-ink transition-transform duration-300 hover:-translate-y-px active:scale-95"
          >
            <ChevronLeftIcon className="h-5 w-5" />
          </Link>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-ink">{p.title}</p>
            <p className="truncate text-[0.7rem] tracking-[0.06em] text-gold-dark">{subtitle}</p>
          </div>
        </div>
        <div className="pointer-events-auto flex shrink-0 flex-col items-end gap-2 sm:flex-row">
          <div className="tour-panel rounded-full">
            <Segmented
              compact
              label={t('tour.quality.label')}
              value={quality}
              onChange={(k) => {
                setQuality(k);
                setManualQuality(true);
                saveQuality(k);
              }}
              options={[
                { key: 'high', text: t('tour.quality.high'), icon: DiamondIcon },
                { key: 'medium', text: t('tour.quality.medium'), icon: BoltIcon },
              ]}
            />
          </div>
          <div className="tour-panel rounded-full">
            <Segmented
              compact
              label={t('tour.light.label')}
              value={night ? 'night' : 'day'}
              onChange={(k) => setNight(k === 'night')}
              options={[
                { key: 'day', text: t('tour.light.day'), icon: SunIcon },
                { key: 'night', text: t('tour.light.night'), icon: MoonIcon },
              ]}
            />
          </div>
        </div>
      </header>

      {/* Bottom bar */}
      <div ref={panel} className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex flex-col items-center gap-2 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-5">
        <AnimatePresence>
          {hintFor && (
            <motion.p
              key={hintFor}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="tour-panel max-w-md rounded-full px-4 py-2 text-center text-xs text-ink-soft"
            >
              {t({ plan: 'tour.hintPlan', inside: 'tour.hintInside', xray: 'tour.xray.hint', lowered: 'tour.lost.lowered' }[hintFor])}
            </motion.p>
          )}
        </AnimatePresence>

        {xrayOn && (
          <Suspense fallback={null}>
            <XrayPanel layers={layers} onToggle={toggleLayer} selected={selected} onClose={unselect} layout={wide ? 'wide' : short ? 'short' : 'tall'} />
          </Suspense>
        )}

        <div className="tour-panel pointer-events-auto flex w-full max-w-full flex-col gap-2 rounded-[1.6rem] p-2 sm:w-auto sm:flex-row sm:items-center sm:rounded-full">
          <div className="flex items-center gap-1.5 sm:shrink-0">
            <div className="min-w-0 flex-1 sm:flex-none">
              <Segmented
                label={t('tour.modes.label')}
                value={mode}
                onChange={(k) => (k === 'plan' ? setMode('plan') : enterRoom(room))}
                options={[
                  { key: 'plan', text: t('tour.modes.plan'), icon: PlanIcon },
                  { key: 'inside', text: t('tour.modes.inside'), icon: EyeIcon },
                ]}
              />
            </div>
            <button
              type="button"
              aria-pressed={xrayOn}
              disabled={!ready}
              onClick={toggleXray}
              className={`flex min-h-12 shrink-0 items-center gap-2 rounded-full border px-3.5 text-left text-xs leading-tight max-[359px]:px-2.5 font-medium transition-colors duration-200 ${
                xrayOn ? 'border-gold bg-gold text-[#1f1f1f]' : 'border-beige bg-surface text-ink-soft hover:border-beige-dark hover:text-ink'
              }`}
            >
              <XrayIcon className="h-4 w-4 shrink-0 max-[359px]:hidden" />
              <span className="max-w-20 xl:max-w-none">{t('tour.xray.title')}</span>
            </button>
          </div>
          <span className="hidden h-6 w-px bg-beige sm:block" aria-hidden />
          <nav aria-label={t('tour.rooms.label')} className="-mx-1 flex min-w-0 gap-1.5 overflow-x-auto px-1 [scrollbar-width:none]">
            {ROOMS.map((r) => {
              const active = mode === 'inside' && room === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  aria-current={active ? 'true' : undefined}
                  onClick={() => enterRoom(r.id)}
                  className={`flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs transition-colors duration-200 ${
                    active
                      ? 'border-ink bg-ink text-on-ink'
                      : 'border-beige bg-surface text-ink-soft hover:border-beige-dark hover:text-ink'
                  }`}
                >
                  {roomLabel(r.id)}
                  <span className={`hidden xl:inline ${active ? 'text-on-ink/80' : 'text-muted'}`}>{roomArea(r)} m²</span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </div>
  );
}
