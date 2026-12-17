import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { TourLoader } from '../components/tour/TourLoader';
import { ROOMS, TOTAL_AREA, roomArea } from '../components/tour/floorplan';
import { initialQuality, saveQuality, savedQuality } from '../components/tour/quality';
import { BoltIcon, ChevronLeftIcon, CubeIcon, DiamondIcon, EyeIcon, MoonIcon, PlanIcon, SunIcon } from '../components/ui/Icons';
import { fetchProperty } from '../lib/properties';
import { formatArea } from '../utils/format';

/*
 * /properties/:id/tour — full-screen 3D tour. This file is small; the scene
 * (three.js, @react-three/*) is a separate chunk loaded below.
 */
const loadScene = () => import('../components/tour/TourCanvas');
const TourCanvas = lazy(loadScene);
export const preloadScene = loadScene;

function hasWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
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
          className={`flex min-h-10 items-center justify-center gap-2 rounded-full px-3.5 text-xs font-medium transition-all duration-300 sm:px-4 ${
            value === key ? 'bg-ink text-white shadow-md shadow-ink/20' : 'text-ink-soft hover:text-ink'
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
  const [hintFor, setHintFor] = useState(null); // which mode's hint is showing
  const [seenHints, setSeenHints] = useState(() => new Set());

  const webgl = useMemo(hasWebGL, []);
  const reducedMotion = useMemo(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false, []);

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
  useEffect(() => {
    if (!ready || seenHints.has(mode)) return;
    setHintFor(mode);
    setSeenHints((s) => new Set(s).add(mode));
    const timer = setTimeout(() => setHintFor(null), 6000);
    return () => clearTimeout(timer);
  }, [ready, mode, seenHints]);

  const enterRoom = useCallback((roomId) => {
    setRoom(roomId);
    setMode('inside');
  }, []);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && setMode('plan');
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const roomLabel = useCallback((rid) => t(`tour.rooms.${rid}`), [t]);
  const goLabel = useCallback((rid) => t('tour.goTo', { room: t(`tour.rooms.${rid}`) }), [t]);
  const onReady = useCallback(() => setReady(true), []);
  // Auto quality: a device that cannot hold ~26 fps on "high" steps down, unless the visitor chose.
  const onSlow = useCallback(() => {
    if (!manualQuality) setQuality((q) => (q === 'high' ? 'medium' : q));
  }, [manualQuality]);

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
          <TourCanvas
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
            title={p.title}
          />
        </Suspense>
      </SceneBoundary>

      {/* Top bar */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start justify-between gap-3 p-3 sm:p-5">
        <div className="tour-panel pointer-events-auto flex min-w-0 items-center gap-3 rounded-full py-1.5 pr-5 pl-1.5">
          <Link
            to={`/properties/${id}`}
            aria-label={t('tour.back')}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink text-white transition-transform duration-300 hover:-translate-y-px active:scale-95"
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
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex flex-col items-center gap-3 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-5">
        <AnimatePresence>
          {hintFor && (
            <motion.p
              key={hintFor}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="tour-panel max-w-md rounded-full px-4 py-2 text-center text-xs text-ink-soft"
            >
              {hintFor === 'plan' ? t('tour.hintPlan') : t('tour.hintInside')}
            </motion.p>
          )}
        </AnimatePresence>

        <div className="tour-panel pointer-events-auto flex w-full max-w-full flex-col gap-2 rounded-[1.6rem] p-2 sm:w-auto sm:flex-row sm:items-center sm:rounded-full">
          <Segmented
            label={t('tour.modes.label')}
            value={mode}
            onChange={(k) => (k === 'plan' ? setMode('plan') : enterRoom(room))}
            options={[
              { key: 'plan', text: t('tour.modes.plan'), icon: PlanIcon },
              { key: 'inside', text: t('tour.modes.inside'), icon: EyeIcon },
            ]}
          />
          <span className="hidden h-6 w-px bg-beige sm:block" aria-hidden />
          <nav aria-label={t('tour.rooms.label')} className="-mx-1 flex gap-1.5 overflow-x-auto px-1 [scrollbar-width:none]">
            {ROOMS.map((r) => {
              const active = mode === 'inside' && room === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  aria-current={active ? 'true' : undefined}
                  onClick={() => enterRoom(r.id)}
                  className={`flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs transition-all duration-300 ${
                    active
                      ? 'border-gold bg-gold text-white'
                      : 'border-beige bg-white text-ink-soft hover:-translate-y-px hover:border-beige-dark hover:text-ink'
                  }`}
                >
                  {roomLabel(r.id)}
                  <span className={`hidden xl:inline ${active ? 'text-white/75' : 'text-muted'}`}>{roomArea(r)} m²</span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </div>
  );
}
