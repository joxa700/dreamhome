import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { buildItems, KIOSK_ID, kioskViewpoint, viewpoint } from '../components/showroom/layout';
import { createRig, resetKeys } from '../components/showroom/rig';
import { ControlsHint, FocusCard, Joystick, KioskCard, Minimap, SearchPanel, ZoneBadge } from '../components/showroom/Hud';
import ProductModal from '../components/showroom/ProductModal';
import BundleCard from '../components/interior/BundleCard';
import CartPanel, { Drawer, DrawerHeader } from '../components/showroom/CartPanel';
import CheckoutPanel from '../components/showroom/CheckoutPanel';
import { initialQuality, saveQuality, savedQuality } from '../components/tour/quality';
import { BagIcon, BoltIcon, ChevronLeftIcon, CubeIcon, DiamondIcon, GridIcon, LayersIcon, MapIcon, SearchIcon } from '../components/ui/Icons';
import { useToast } from '../components/ui/Toast';
import { useAddBundle } from '../hooks/useAddBundle';
import { useBundles } from '../hooks/useBundles';
import { useRatings } from '../hooks/useRatings';
import { useSceneRecovery } from '../hooks/useSceneRecovery';
import { useCart } from '../context/CartContext';
import { fetchShowroomProducts, localized } from '../lib/furniture';
import { hasWebGL } from '../lib/webgl';
import { formatUzs } from '../utils/format';
import { EASE_LUX } from '../components/Page';

/*
 * /interior/showroom — DREAMHOME Interior, the 3D walk-through showroom. This page
 * holds no three.js: the scene is a lazy chunk (components/showroom/
 * ShowroomCanvas), loaded behind the entry screen, which doubles as the
 * loading screen. Everything on top of the canvas — entry, pause card,
 * minimap, focus card, search, product modal, joystick, cart and the smart
 * kiosk's checkout — lives here.
 */

const loadScene = () => import('../components/showroom/ShowroomCanvas');
const ShowroomCanvas = lazy(loadScene);

class SceneBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    return this.state.error ? this.props.fallback : this.props.children;
  }
}

function Message({ title, text, children }) {
  const { t } = useTranslation();
  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-ivory px-6 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full border border-beige-dark text-gold-dark">
        <CubeIcon className="h-7 w-7" />
      </span>
      <p className="eyebrow mt-8">{t('interior.brand')}</p>
      <h1 className="mt-3 max-w-xl text-3xl leading-tight sm:text-4xl">{title}</h1>
      <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-soft">{text}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">{children}</div>
    </div>
  );
}

const isTouch = () => window.matchMedia?.('(pointer: coarse)').matches ?? false;

/** The product's thumbnail flying from "Savatga" into the cart button. */
function FlyToCart({ flights, onLanded }) {
  return (
    <div className="pointer-events-none fixed inset-0 z-[130]" aria-hidden>
      {flights.map((f) => (
        <motion.div
          key={f.id}
          className="absolute top-0 left-0 h-16 w-16 overflow-hidden rounded-2xl border border-beige bg-surface shadow-xl"
          initial={{ x: f.from.x - 32, y: f.from.y - 32, scale: 1, opacity: 1 }}
          animate={{
            x: [f.from.x - 32, (f.from.x + f.to.x) / 2 - 32, f.to.x - 32],
            y: [f.from.y - 32, Math.min(f.from.y, f.to.y) - 110, f.to.y - 32],
            scale: [1, 0.85, 0.3],
            opacity: [1, 1, 0.5],
          }}
          transition={{ duration: 0.85, ease: [0.45, 0, 0.25, 1] }}
          onAnimationComplete={() => onLanded(f.id)}
        >
          {f.img ? <img src={f.img} alt="" className="h-full w-full object-contain p-1" /> : <BagIcon className="m-auto mt-4 h-8 w-8 text-gold-dark" />}
        </motion.div>
      ))}
    </div>
  );
}

export default function Interior() {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage;
  const rig = useMemo(createRig, []);
  const touch = useMemo(isTouch, []);
  const webgl = useMemo(hasWebGL, []);
  const reducedMotion = useMemo(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false, []);

  const [products, setProducts] = useState(null); // null = loading
  const [failed, setFailed] = useState(false);
  const [progress, setProgress] = useState({ pct: null, loaded: 0, total: 0 });
  const [ready, setReady] = useState(false);
  const [entered, setEntered] = useState(false);
  const [locked, setLocked] = useState(false);
  const [quality, setQuality] = useState(initialQuality);
  const [manualQuality, setManualQuality] = useState(() => Boolean(savedQuality()));
  const [focusedId, setFocusedId] = useState(null);
  const [zone, setZone] = useState(null);
  const [mapOpen, setMapOpen] = useState(() => !isTouch());
  const [searchOpen, setSearchOpen] = useState(false);
  const [inspectId, setInspectId] = useState(null);
  const [variants, setVariants] = useState({});
  const [hint, setHint] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [bundlesOpen, setBundlesOpen] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [flights, setFlights] = useState([]);
  const [bump, setBump] = useState(0);
  const canvas = useRef(null);
  const cartButton = useRef(null);
  const checkoutOnArrival = useRef(false);
  const cart = useCart();
  const toast = useToast();
  const { sync: syncCart } = cart;

  useEffect(() => {
    let alive = true;
    fetchShowroomProducts()
      .then((list) => {
        if (!alive) return;
        setProducts(list);
        syncCart(list); // fresh prices; products no longer on sale leave the cart
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [syncCart]);

  useEffect(() => {
    const prev = document.title;
    document.title = `${t('interior.brand')} — ${t('app.name')}`;
    return () => {
      document.title = prev;
    };
  }, [t]);

  const items = useMemo(() => (products ? buildItems(products) : []), [products]);
  const byId = useMemo(() => new Map(items.filter((i) => i.product).map((i) => [i.product.id, i])), [items]);
  const atKiosk = focusedId === KIOSK_ID;
  const focused = focusedId && !atKiosk ? byId.get(focusedId)?.product : null;
  const inspected = inspectId ? byId.get(inspectId) : null;

  const paused = Boolean(inspectId); // the 3D canvas stops while the product modal is open
  const panel = searchOpen || Boolean(inspectId) || cartOpen || checkoutOpen || bundlesOpen;
  const walking = entered && !panel && (touch || locked);
  useEffect(() => {
    rig.enabled = walking;
    if (!walking) resetKeys(rig);
  }, [rig, walking]);

  /* ---------------------------------------------------------- pointer lock */

  const lock = useCallback(() => {
    if (touch || !canvas.current) return;
    try {
      const p = canvas.current.requestPointerLock?.();
      p?.catch?.(() => {});
    } catch {
      // not allowed right now: the pause card stays and offers a click
    }
  }, [touch]);

  useEffect(() => {
    const change = () => setLocked(Boolean(canvas.current) && document.pointerLockElement === canvas.current);
    document.addEventListener('pointerlockchange', change);
    return () => {
      document.removeEventListener('pointerlockchange', change);
      if (document.pointerLockElement) document.exitPointerLock?.();
    };
  }, []);

  const unlock = () => {
    if (document.pointerLockElement) document.exitPointerLock?.();
  };

  // /interior/showroom?product=<id> (from a product page): walk straight to that piece.
  const { ratings } = useRatings();
  const bundles = useBundles();
  const addBundle = useAddBundle();
  const [params] = useSearchParams();
  const wanted = params.get('product');
  const enter = () => {
    setEntered(true);
    const item = byId.get(wanted);
    if (item) rig.goTo = viewpoint(item.place);
    lock();
    setHint(true);
  };

  useEffect(() => {
    if (!hint) return undefined;
    const id = setTimeout(() => setHint(false), 7000);
    return () => clearTimeout(id);
  }, [hint]);

  /* --------------------------------------------------------------- actions */

  const openCheckout = useCallback(() => {
    unlock();
    setSearchOpen(false);
    setCartOpen(false);
    setCheckoutOpen(true);
  }, []);

  const inspect = useCallback(
    (id) => {
      if (id === KIOSK_ID) return openCheckout();
      if (!id || !byId.has(id)) return;
      unlock();
      setSearchOpen(false);
      setInspectId(id);
    },
    [byId, openCheckout]
  );

  const closeInspect = () => {
    setInspectId(null);
    lock(); // works when closed by a click; after Esc the pause card asks for one
  };

  const goTo = useCallback(
    (product) => {
      const item = byId.get(product.id);
      if (!item) return;
      rig.goTo = viewpoint(item.place);
      setSearchOpen(false);
      if (!entered) setEntered(true);
      lock();
    },
    [byId, rig, entered, lock]
  );

  /** Walks to the kiosk; with `checkout` the checkout opens on arrival. */
  const goToKiosk = useCallback(
    (checkout = true) => {
      rig.goTo = kioskViewpoint();
      checkoutOnArrival.current = checkout;
      setCartOpen(false);
      setSearchOpen(false);
      if (!entered) setEntered(true);
      lock();
    },
    [rig, entered, lock]
  );
  const onArrive = useCallback(() => {
    if (!checkoutOnArrival.current) return;
    checkoutOnArrival.current = false;
    openCheckout();
  }, [openCheckout]);

  const openCart = () => {
    unlock();
    setSearchOpen(false);
    setCartOpen(true);
  };
  const closeCart = () => {
    setCartOpen(false);
    lock();
  };
  const closeCheckout = () => {
    setCheckoutOpen(false);
    lock();
  };

  const addToCart = (product, variant, qty, from) => {
    if (!cart.add(product, variant, qty)) {
      toast.show(t('interior.cart.full'));
      return;
    }
    toast.show(t('interior.cart.added', { name: localized(product, 'name', lng), count: qty }));
    const a = from?.getBoundingClientRect();
    const b = cartButton.current?.getBoundingClientRect();
    if (a && b && !reducedMotion) {
      setFlights((list) => [
        ...list,
        {
          id: `${product.id}-${Date.now()}`,
          img: product.thumbnail_url,
          from: { x: a.left + a.width / 2, y: a.top + a.height / 2 },
          to: { x: b.left + b.width / 2, y: b.top + b.height / 2 },
        },
      ]);
    } else setBump((n) => n + 1);
    closeInspect();
  };
  const openBundles = () => {
    unlock();
    setSearchOpen(false);
    setBundlesOpen(true);
  };
  const closeBundles = () => {
    setBundlesOpen(false);
    lock();
  };
  const addWholeBundle = (bundle) => {
    if (!addBundle(bundle)) return;
    setBump((n) => n + 1);
    if (inspectId) closeInspect();
    else closeBundles();
  };
  const onLanded = useCallback((id) => {
    setFlights((list) => list.filter((f) => f.id !== id));
    setBump((n) => n + 1);
  }, []);

  const onOrdered = useCallback(() => setPrinting(true), []);
  useEffect(() => {
    if (!printing) return undefined;
    const id = setTimeout(() => setPrinting(false), 9000);
    return () => clearTimeout(id);
  }, [printing]);

  const openSearch = () => {
    unlock();
    setSearchOpen(true);
  };
  const closeSearch = () => {
    setSearchOpen(false);
    lock();
  };

  // E — inspect (or the kiosk), B — cart, F — search, M — map (by physical key: works in any layout)
  useEffect(() => {
    const onKey = (e) => {
      if (!entered || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (e.target?.closest?.('input, textarea, select')) return;
      if (inspectId || checkoutOpen || bundlesOpen) return;
      if (e.code === 'KeyB') {
        e.preventDefault();
        if (cartOpen) closeCart();
        else openCart();
        return;
      }
      if (cartOpen) return;
      if (e.code === 'KeyE' && focusedId && !searchOpen) {
        e.preventDefault();
        inspect(focusedId);
      } else if (e.code === 'KeyF') {
        e.preventDefault();
        if (searchOpen) closeSearch();
        else openSearch();
      } else if (e.code === 'KeyM') {
        e.preventDefault();
        setMapOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entered, inspectId, focusedId, searchOpen, cartOpen, checkoutOpen, bundlesOpen, inspect]);

  const onProgress = useCallback((pct, { loaded, total }) => setProgress({ pct, loaded, total }), []);
  const onReady = useCallback(() => setReady(true), []);
  const onSlow = useCallback(() => {
    if (!manualQuality) setQuality((q) => (q === 'high' ? 'medium' : q));
  }, [manualQuality]);
  // Lost graphics or a frozen hall: back on "medium". The visitor keeps their place (rig) and the cart.
  const onLowered = useCallback(() => toast.show(t('tour.lost.lowered'), { duration: 6000 }), [toast, t]);
  const { sceneKey, status, onLost, onStall } = useSceneRecovery({ quality, setQuality, onLowered });
  useEffect(() => {
    if (status !== 'recovering') return;
    setReady(false); // the loading card, until the new scene is up
    setProgress({ pct: null, loaded: 0, total: 0 });
    setInspectId(null); // its 360° view lost its graphics too
    setFocusedId(null);
  }, [status]);
  const onCanvas = useCallback((el) => {
    canvas.current = el;
  }, []);
  const onFocus = useCallback((id) => setFocusedId(id), []);

  const labels = useMemo(
    () => ({
      zones: Object.fromEntries(['living', 'bedroom', 'kitchen', 'office', 'decor'].map((z) => [z, t(`interior.zones.${z}`)])),
      brand: t('interior.brand'),
      empty: t('interior.showroom.empty'),
      tagline: t('interior.showroom.dressing.tagline'),
      newCollection: t('interior.showroom.dressing.newCollection'),
      reception: t('interior.showroom.dressing.reception'),
      // the price stand next to each product
      stands: Object.fromEntries(
        items
          .filter((i) => i.product)
          .map(({ product: p }) => [p.id, { name: localized(p, 'name', lng), price: formatUzs(p.price_uzs, t) }])
      ),
    }),
    [t, lng, items]
  );

  // the kiosk's floating screen
  const kioskLabels = useMemo(
    () => ({
      eyebrow: t('interior.brand'),
      title: t('interior.kiosk.title'),
      line: cart.count ? t('interior.kiosk.cartLine', { count: cart.count, total: formatUzs(cart.total, t) }) : t('interior.kiosk.cartEmpty'),
      hint: touch ? t('interior.kiosk.hintTouch') : t('interior.kiosk.hint'),
      count: cart.count,
    }),
    [t, cart.count, cart.total, touch]
  );

  const catalog = (
    <Link to="/interior" className="btn btn-primary">
      <GridIcon className="h-4 w-4" />
      {t('interior.catalog.open')}
    </Link>
  );
  const home = (
    <Link to="/" className="btn btn-outline">
      <ChevronLeftIcon className="h-4 w-4" />
      {t('interior.showroom.home')}
    </Link>
  );

  if (!webgl) {
    return (
      <Message title={t('interior.showroom.noWebgl.title')} text={t('interior.showroom.noWebgl.text')}>
        {catalog}
        {home}
      </Message>
    );
  }
  if (failed) {
    return (
      <Message title={t('interior.showroom.error.title')} text={t('interior.showroom.error.text')}>
        <button type="button" onClick={() => window.location.reload()} className="btn btn-primary">
          {t('tour.error.retry')}
        </button>
        {home}
      </Message>
    );
  }

  if (status === 'failed') {
    return (
      <Message title={t('tour.lost.title')} text={t('tour.lost.text')}>
        <button type="button" onClick={() => window.location.reload()} className="btn btn-primary">
          {t('tour.error.retry')}
        </button>
        {catalog}
      </Message>
    );
  }

  const showPause = entered && !touch && !locked && !panel;
  const pct = progress.pct == null ? null : Math.round(progress.pct);
  const streaming = ready && progress.total > 0 && progress.loaded < progress.total;

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#e9e5dd] select-none">
      <SceneBoundary
        fallback={
          <Message title={t('interior.showroom.error.title')} text={t('interior.showroom.error.text')}>
            <button type="button" onClick={() => window.location.reload()} className="btn btn-primary">
              {t('tour.error.retry')}
            </button>
            {home}
          </Message>
        }
      >
        {products && status === 'ok' && (
          <Suspense fallback={null}>
            <ShowroomCanvas
              key={sceneKey}
              items={items}
              rig={rig}
              quality={quality}
              paused={paused}
              reducedMotion={reducedMotion}
              labels={labels}
              kioskLabels={kioskLabels}
              variants={variants}
              printing={printing}
              focusedId={walking || touch ? focusedId : null}
              onFocus={onFocus}
              onZone={setZone}
              onPick={inspect}
              onArrive={onArrive}
              onProgress={onProgress}
              onReady={onReady}
              onSlow={onSlow}
              onLost={onLost}
              onStall={onStall}
              onCanvas={onCanvas}
            />
          </Suspense>
        )}
      </SceneBoundary>

      {/* ------------------------------------------------------------ HUD */}
      {entered && (
        <>
          <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start justify-between gap-3 p-3 sm:p-5">
            <div className="flex flex-col items-start gap-2">
              <div className="tour-panel pointer-events-auto flex items-center gap-3 rounded-full p-1.5 sm:pr-4">
                <Link
                  to="/interior"
                  aria-label={t('interior.showroom.exit')}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-on-ink transition-transform duration-300 hover:-translate-y-px active:scale-95"
                >
                  <ChevronLeftIcon className="h-5 w-5" />
                </Link>
                <span className="hidden font-serif text-sm text-ink sm:inline">{t('interior.brand')}</span>
              </div>
              <AnimatePresence>
                {mapOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.25, ease: EASE_LUX }}
                  >
                    <Minimap
                      rig={rig}
                      items={items}
                      zone={zone}
                      focusedId={focusedId}
                      onGo={goTo}
                      onKiosk={() => goToKiosk(false)}
                      compact={touch}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
              <ZoneBadge zone={zone} />
            </div>

            <div className="pointer-events-auto flex shrink-0 flex-col items-end gap-2 sm:flex-row sm:items-center">
              <div role="radiogroup" aria-label={t('tour.quality.label')} className="tour-panel flex rounded-full p-1">
                {[
                  ['high', DiamondIcon],
                  ['medium', BoltIcon],
                ].map(([k, Icon]) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={quality === k}
                    onClick={() => {
                      setQuality(k);
                      setManualQuality(true);
                      saveQuality(k);
                    }}
                    className={`flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors duration-200 ${
                      quality === k ? 'bg-ink text-on-ink' : 'text-ink-soft hover:text-ink'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="sr-only sm:not-sr-only">{t(`tour.quality.${k}`)}</span>
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <button
                  ref={cartButton}
                  type="button"
                  onClick={openCart}
                  aria-label={t('interior.cart.open', { count: cart.count })}
                  title={`${t('interior.cart.title')} (B)`}
                  className="tour-panel relative flex h-11 w-11 items-center justify-center rounded-full text-ink transition-transform duration-300 hover:-translate-y-px"
                >
                  <BagIcon className="h-5 w-5" />
                  {cart.count > 0 && (
                    <span
                      key={bump}
                      className="cart-bump absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1 text-[0.65rem] font-semibold text-white tabular-nums shadow"
                    >
                      {cart.count}
                    </span>
                  )}
                </button>
                {bundles.length > 0 && (
                  <button
                    type="button"
                    onClick={openBundles}
                    aria-label={t('bundles.title')}
                    title={t('bundles.title')}
                    className="tour-panel flex h-11 w-11 items-center justify-center rounded-full text-ink transition-transform duration-300 hover:-translate-y-px"
                  >
                    <LayersIcon className="h-5 w-5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={openSearch}
                  aria-label={t('interior.showroom.controls.search')}
                  title={`${t('interior.showroom.controls.search')} (F)`}
                  className="tour-panel flex h-11 w-11 items-center justify-center rounded-full text-ink transition-transform duration-300 hover:-translate-y-px"
                >
                  <SearchIcon className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setMapOpen((v) => !v)}
                  aria-pressed={mapOpen}
                  aria-label={t('interior.showroom.controls.map')}
                  title={`${t('interior.showroom.controls.map')} (M)`}
                  className={`flex h-11 w-11 items-center justify-center rounded-full transition-transform duration-300 hover:-translate-y-px ${
                    mapOpen ? 'bg-ink text-on-ink' : 'tour-panel text-ink'
                  }`}
                >
                  <MapIcon className="h-5 w-5" />
                </button>
              </div>
            </div>
          </header>

          {/* crosshair: where "looking at" is measured */}
          {!touch && locked && (
            <div className="pointer-events-none absolute top-1/2 left-1/2 z-20 -translate-x-1/2 -translate-y-1/2" aria-hidden>
              <span
                className={`block rounded-full border transition-all duration-200 ${
                  focusedId ? 'h-5 w-5 border-gold bg-gold/15' : 'h-1.5 w-1.5 border-white/90 bg-white/80'
                }`}
              />
            </div>
          )}

          {/* bottom: focus card, hint, joystick */}
          <div
            className={`pointer-events-none absolute inset-x-0 z-30 flex flex-col items-center gap-2 px-3 sm:px-5 ${
              touch ? 'bottom-[calc(10rem+env(safe-area-inset-bottom))]' : 'bottom-[max(1.25rem,env(safe-area-inset-bottom))]'
            }`}
          >
            <FocusCard product={focused} touch={touch} onInspect={() => inspect(focusedId)} />
            <KioskCard show={atKiosk} count={cart.count} total={cart.total} touch={touch} onOpen={openCheckout} />
            <AnimatePresence>
              {streaming && (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="tour-panel rounded-full px-3.5 py-1.5 text-[0.7rem] text-ink-soft tabular-nums"
                >
                  {t('interior.showroom.streaming', { loaded: progress.loaded, total: progress.total })}
                </motion.p>
              )}
              {hint && !focusedId && (
                <motion.div
                  key="hint"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  className="tour-panel max-w-full rounded-2xl px-4 py-2.5 sm:rounded-full"
                >
                  {touch ? <p className="text-center text-xs text-ink-soft">{t('interior.showroom.touchHint')}</p> : <ControlsHint />}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {touch && (
            <div className="pointer-events-none absolute bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-5 z-30">
              <Joystick rig={rig} />
            </div>
          )}
        </>
      )}

      <SearchPanel open={searchOpen} items={items} onClose={closeSearch} onGo={goTo} />

      <ProductModal
        product={inspected?.product ?? null}
        zone={inspected?.zone}
        variant={inspected ? variants[inspected.product.id] ?? null : null}
        onVariant={(v) => inspected && setVariants((m) => ({ ...m, [inspected.product.id]: v }))}
        rating={ratings?.get(inspectId)}
        reviews={Boolean(ratings)}
        bundles={inspectId ? bundles.filter((b) => b.items.some((i) => i.product_id === inspectId)) : []}
        onAddBundle={addWholeBundle}
        onAdd={addToCart}
        onClose={closeInspect}
      />

      <Drawer open={bundlesOpen} onClose={closeBundles} label={t('bundles.title')} wide>
        <DrawerHeader eyebrow={t('interior.brand')} title={t('bundles.title')} onClose={closeBundles} />
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {bundles.map((b) => (
            <BundleCard key={b.id} bundle={b} onAdd={addWholeBundle} linked={false} />
          ))}
        </div>
      </Drawer>
      <CartPanel open={cartOpen} onClose={closeCart} onCheckout={() => goToKiosk(true)} />
      <CheckoutPanel open={checkoutOpen} onClose={closeCheckout} onOrdered={onOrdered} />
      <FlyToCart flights={flights} onLanded={onLanded} />

      {/* ------------------------------------------------- entry and pause */}
      <AnimatePresence>
        {(!entered || !ready || showPause) && (
          <motion.div
            key="entry"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.5 } }}
            className={`absolute inset-0 z-40 flex items-center justify-center overflow-y-auto p-4 ${
              ready ? 'bg-ivory/35 backdrop-blur-md' : 'bg-ivory/80 backdrop-blur-xl'
            }`}
          >
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: EASE_LUX }}
              className="card-lux w-full max-w-xl p-7 text-center shadow-2xl sm:p-10"
            >
              <p className="eyebrow">{entered ? t('interior.showroom.paused') : t('interior.showroom.eyebrow')}</p>
              <h1 className="mt-3 text-3xl leading-tight sm:text-[2.6rem]">{t('interior.brand')}</h1>
              {!entered && <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-ink-soft">{t('interior.showroom.lead')}</p>}

              {!ready ? (
                <div className="mx-auto mt-8 w-64 max-w-full" role="status" aria-live="polite">
                  <div className="h-[3px] overflow-hidden rounded-full bg-beige">
                    {pct == null ? (
                      <div className="tour-indeterminate h-full w-1/3 rounded-full bg-gold" />
                    ) : (
                      <div
                        className="h-full rounded-full bg-gold transition-[width] duration-500 ease-[var(--ease-lux)]"
                        style={{ width: `${Math.max(pct, 4)}%` }}
                      />
                    )}
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs text-muted">
                    <span>{pct == null ? t('interior.showroom.loadingEngine') : t('interior.showroom.loading')}</span>
                    {pct != null && <span className="tabular-nums">{pct}%</span>}
                  </div>
                </div>
              ) : (
                <div className="mt-8 flex flex-wrap justify-center gap-3">
                  <button type="button" onClick={entered ? lock : enter} className="btn btn-primary px-8">
                    {entered ? t('interior.showroom.resume') : t('interior.showroom.enter')}
                  </button>
                  <Link to="/interior" className="btn btn-outline">
                    {entered ? t('interior.showroom.exit') : t('interior.catalog.open')}
                  </Link>
                </div>
              )}

              <div className="mt-8 border-t border-beige pt-6">
                {touch ? <p className="text-xs leading-relaxed text-ink-soft">{t('interior.showroom.touchHint')}</p> : <ControlsHint />}
              </div>
              {!entered && (
                <Link to="/" className="mt-6 inline-block text-xs text-muted transition-colors hover:text-ink">
                  {t('interior.showroom.home')}
                </Link>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
