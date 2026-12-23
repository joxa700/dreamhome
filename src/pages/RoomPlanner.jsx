import { Component, lazy, Suspense, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import CartDock from '../components/interior/CartDock';
import { ConfirmModal } from '../components/dashboard/DashboardUI';
import {
  addItem,
  DEFAULT_ROOM,
  isValid,
  ITEMS_MAX,
  loadPlan,
  moveItem,
  parseSize,
  refit,
  removeItem,
  ROOM_MAX,
  ROOM_MIN,
  savePlan,
  spec,
  totalPrice,
  TURN,
  turnItem,
} from '../components/planner/plan';
import { BagIcon, ChevronLeftIcon, CloseIcon, CubeIcon, MapIcon, PlusIcon, SearchIcon, TrashIcon, TurnLeftIcon, TurnRightIcon } from '../components/ui/Icons';
import ImageWithFallback from '../components/ui/ImageWithFallback';
import Spinner from '../components/ui/Spinner';
import { useToast } from '../components/ui/Toast';
import { useCart } from '../context/CartContext';
import { fetchShowroomProducts, localized, variantName } from '../lib/furniture';
import { filterFurniture, EMPTY_FURNITURE_FILTERS, furnitureOptions } from '../utils/furnitureFilters';
import { formatUzs } from '../utils/format';

const PlannerScene = lazy(() => import('../components/planner/PlannerScene'));

function hasWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

class SceneBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/**
 * /interior/planner — the visitor's own room at real scale: its size,
 * furniture from the catalogue, dragged and turned in 3D. The plan lives in
 * localStorage. `?add=<product id>` (product page) puts that piece in.
 */
export default function RoomPlanner() {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage;
  const toast = useToast();
  const { count, addMany, sync } = useCart();
  const [params, setParams] = useSearchParams();
  const wanted = useRef(params.get('add'));
  const webgl = useMemo(hasWebGL, []);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [attempt, setAttempt] = useState(0);
  const [products, setProducts] = useState([]);
  const [room, setRoom] = useState(DEFAULT_ROOM);
  const [items, setItems] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [blocked, setBlocked] = useState(false);
  const [view, setView] = useState({ name: '3d' });
  const [tab, setTab] = useState('catalog');
  const [clearing, setClearing] = useState(false);
  const cartDock = useRef(null);

  // The handlers read the latest plan without being rebuilt on every drag step.
  const plan = useRef({ items, room });
  plan.current = { items, room };
  const commit = useCallback((next) => {
    plan.current = { ...plan.current, items: next };
    setItems(next);
  }, []);

  useEffect(() => {
    const prev = document.title;
    document.title = `${t('planner.title')} — ${t('interior.brand')}`;
    return () => {
      document.title = prev;
    };
  }, [t]);

  /* ---------------------------------------------------- load and save */

  useEffect(() => {
    let alive = true;
    setStatus('loading');
    fetchShowroomProducts()
      .then((list) => {
        if (!alive) return;
        sync(list);
        setProducts(list);
        const saved = loadPlan(list);
        let next = saved.items;
        if (saved.missing) toast.show(t('planner.toast.missing', { count: saved.missing }));
        const product = list.find((p) => p.id === wanted.current);
        if (product) {
          wanted.current = null;
          const added = addItem(next, product, saved.room);
          if (added) {
            next = added;
            setSelectedId(added.at(-1).id);
          } else toast.show(t('planner.toast.noSpace'));
        }
        setRoom(saved.room);
        setItems(next);
        setStatus('ready');
      })
      .catch(() => alive && setStatus('error'));
    return () => {
      alive = false;
    };
    // once per attempt: a language change must not reload the plan
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt, sync]);

  // The piece from ?add= is in the plan now: a reload must not add another.
  useEffect(() => {
    if (status === 'ready' && params.has('add')) setParams({}, { replace: true });
  }, [status, params, setParams]);

  const [saved, setSaved] = useState(true);
  useEffect(() => {
    if (status !== 'ready') return undefined;
    const store = () => setSaved(savePlan(plan.current.room, plan.current.items));
    const id = setTimeout(store, 300);
    window.addEventListener('pagehide', store);
    return () => {
      clearTimeout(id);
      window.removeEventListener('pagehide', store);
    };
  }, [status, room, items]);
  // Leaving through a link before the 300 ms are over must not lose the last step.
  const ready = useRef(false);
  ready.current = status === 'ready';
  useEffect(() => () => void (ready.current && savePlan(plan.current.room, plan.current.items)), []);

  /* --------------------------------------------------------- the plan */

  const select = useCallback((id) => {
    setSelectedId(id);
    setBlocked(false);
  }, []);
  const move = useCallback(
    (id, x, z) => {
      const next = moveItem(plan.current.items, id, x, z, plan.current.room);
      setBlocked(!next);
      if (next) commit(next);
    },
    [commit]
  );
  const turnTo = useCallback(
    (id, deg) => {
      const item = plan.current.items.find((i) => i.id === id);
      if (!item || (((deg - item.rot) % 360) + 360) % 360 === 0) return true;
      const next = turnItem(plan.current.items, id, deg, plan.current.room);
      setBlocked(!next);
      if (next) commit(next);
      return Boolean(next);
    },
    [commit]
  );
  const release = useCallback(() => setBlocked(false), []);
  const turnBy = useCallback(
    (id, delta) => {
      const item = plan.current.items.find((i) => i.id === id);
      if (item && !turnTo(id, item.rot + delta)) toast.show(t('planner.toast.noTurn'));
    },
    [turnTo, toast, t]
  );
  const remove = useCallback(
    (id) => {
      commit(removeItem(plan.current.items, id));
      select(null);
    },
    [commit, select]
  );
  const add = (product) => {
    if (items.length >= ITEMS_MAX) {
      toast.show(t('planner.toast.full', { count: ITEMS_MAX }));
      return;
    }
    const next = addItem(items, product, room);
    if (!next) {
      toast.show(t('planner.toast.noSpace'));
      return;
    }
    commit(next);
    select(next.at(-1).id);
  };
  const paint = (id, hex) => commit(items.map((i) => (i.id === id ? { ...i, hex } : i)));

  /** Returns whether the room took the new size. */
  const resize = (patch) => {
    const next = { ...room, ...patch };
    if (next.w === room.w && next.l === room.l) return true;
    let list = items;
    if (!isValid(items, next)) {
      const fitted = refit(items, next);
      if (fitted.lost.length) {
        toast.show(t('planner.toast.tooSmall'));
        return false;
      }
      list = fitted.items;
    }
    setRoom(next);
    commit(list);
    setView((v) => ({ ...v }));
    return true;
  };

  // Delete — remove, R — turn (Shift: the other way), arrows — nudge by 5 cm, Esc — deselect
  useEffect(() => {
    if (!selectedId) return undefined;
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target?.closest?.('input, textarea, select, [role=dialog]')) return;
      const item = plan.current.items.find((i) => i.id === selectedId);
      if (!item) return;
      const step = { ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, -0.05], ArrowDown: [0, 0.05] }[e.key];
      if (step) move(item.id, item.x + step[0], item.z + step[1]);
      else if (e.key === 'Delete' || e.key === 'Backspace') remove(item.id);
      else if (e.code === 'KeyR') turnBy(item.id, e.shiftKey ? TURN : -TURN);
      else if (e.key === 'Escape') select(null);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedId, move, remove, turnBy, select]);

  const total = totalPrice(items);
  const addAll = () => {
    const groups = new Map();
    for (const { product, hex } of items) {
      const key = `${product.id}|${hex}`;
      const g = groups.get(key) ?? { product, variant: (product.variants ?? []).find((v) => v.hex === hex) ?? null, qty: 0 };
      groups.set(key, { ...g, qty: g.qty + 1 });
    }
    const left = addMany([...groups.values()]);
    toast.show(left ? t('planner.toast.partly', { count: left }) : t('planner.toast.inCart', { count: items.length }));
    cartDock.current?.open();
  };

  const selected = items.find((i) => i.id === selectedId) ?? null;

  const notice = (title, action) => (
    <div className="flex h-full flex-col items-center justify-center gap-5 px-6 text-center">
      <CubeIcon className="h-9 w-9 text-gold-dark" />
      <p className="max-w-sm text-sm leading-relaxed text-ink-soft">{title}</p>
      {action}
    </div>
  );
  const toCatalog = (
    <Link to="/interior/catalog" className="btn btn-outline">
      {t('interior.catalog.open')}
    </Link>
  );

  return (
    <div className="fixed inset-0 flex flex-col bg-ivory text-ink">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-beige bg-surface px-2 sm:px-4">
        <Link
          to="/interior/catalog"
          aria-label={t('interior.catalog.title')}
          title={t('interior.catalog.title')}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-ivory hover:text-ink"
        >
          <ChevronLeftIcon className="h-5 w-5" />
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-lg sm:text-xl">{t('planner.title')}</h1>
        <button
          type="button"
          onClick={() => cartDock.current?.open()}
          aria-label={t('interior.cart.open', { count })}
          title={t('interior.cart.title')}
          className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-ivory"
        >
          <BagIcon className="h-5 w-5" />
          {count > 0 && (
            <span key={count} className="cart-bump absolute top-0.5 right-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1 text-[0.65rem] font-semibold text-white tabular-nums">
              {count}
            </span>
          )}
        </button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* the room */}
        <div className="relative min-h-0 flex-1 bg-gradient-to-b from-ivory to-beige/60 select-none">
          {status === 'error' ? (
            notice(
              t('dashboard.loadError'),
              <button type="button" onClick={() => setAttempt((n) => n + 1)} className="btn btn-outline">
                {t('catalog.retry')}
              </button>
            )
          ) : !webgl ? (
            notice(t('planner.noWebgl'), toCatalog)
          ) : status === 'loading' ? (
            <div className="flex h-full items-center justify-center">
              <Spinner />
            </div>
          ) : (
            <SceneBoundary fallback={notice(t('planner.sceneError'), toCatalog)}>
              <Suspense
                fallback={
                  <div className="flex h-full items-center justify-center">
                    <Spinner />
                  </div>
                }
              >
                <PlannerScene
                  room={room}
                  items={items}
                  selectedId={selectedId}
                  blocked={blocked}
                  view={view}
                  label={t('planner.sceneLabel', { w: room.w, l: room.l, count: items.length })}
                  onSelect={select}
                  onMove={move}
                  onTurn={turnTo}
                  onRelease={release}
                />
              </Suspense>
              <div className="absolute top-3 right-3 flex rounded-full border border-beige bg-surface p-1 shadow-sm" role="group" aria-label={t('planner.view.label')}>
                {[
                  ['3d', CubeIcon],
                  ['top', MapIcon],
                ].map(([name, Icon]) => (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={view.name === name}
                    onClick={() => setView({ name })}
                    className={`flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors ${view.name === name ? 'bg-ink text-on-ink' : 'text-ink-soft hover:text-ink'}`}
                  >
                    <Icon className="h-4 w-4" />
                    {t(`planner.view.${name}`)}
                  </button>
                ))}
              </div>
              {selected ? (
                <SelectedCard key={selected.id} item={selected} onTurn={(d) => turnBy(selected.id, d)} onPaint={(hex) => paint(selected.id, hex)} onRemove={() => remove(selected.id)} onClose={() => select(null)} />
              ) : (
                <p className="pointer-events-none absolute inset-x-3 bottom-3 text-center text-xs text-ink-soft">
                  <span className="inline-block rounded-2xl bg-surface/90 px-3.5 py-2">{t(items.length ? 'planner.hint' : 'planner.hintEmpty')}</span>
                </p>
              )}
            </SceneBoundary>
          )}
        </div>

        {/* size, catalogue, list, total */}
        <aside className="flex h-[46dvh] shrink-0 flex-col border-t border-beige bg-surface lg:h-auto lg:w-[23rem] lg:border-t-0 lg:border-l">
          <div className="grid grid-cols-2 gap-3 border-b border-beige px-4 py-2 lg:py-3">
            <SizeField label={t('planner.width')} value={room.w} onCommit={(w) => resize({ w })} />
            <SizeField label={t('planner.length')} value={room.l} onCommit={(l) => resize({ l })} />
          </div>
          <div className="flex gap-1 border-b border-beige px-3" role="tablist" aria-label={t('planner.title')}>
            {[
              ['catalog', t('planner.tabs.catalog')],
              ['room', `${t('planner.tabs.room')} · ${items.length}`],
            ].map(([key, text]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={`-mb-px min-h-11 border-b-2 px-3 text-sm transition-colors ${tab === key ? 'border-gold font-medium text-ink' : 'border-transparent text-muted hover:text-ink'}`}
              >
                {text}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" role="tabpanel">
            {tab === 'catalog' ? (
              <Catalog products={products} loading={status === 'loading'} onAdd={add} />
            ) : items.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-muted">{t('planner.empty')}</p>
            ) : (
              <ul className="p-2">
                {items.map((i) => (
                  <li key={i.id} className={`flex items-center rounded-xl ${i.id === selectedId ? 'bg-ivory' : ''}`}>
                    <button type="button" aria-pressed={i.id === selectedId} onClick={() => select(i.id)} className="flex min-w-0 flex-1 items-center gap-3 p-2 text-left">
                      <Thumb product={i.product} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-ink">{localized(i.product, 'name', lng)}</span>
                        <span className="block text-xs text-muted tabular-nums">{formatUzs(i.product.price_uzs, t)}</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(i.id)}
                      aria-label={t('planner.removeNamed', { name: localized(i.product, 'name', lng) })}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:text-[#a2473c]"
                    >
                      <TrashIcon className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="flex items-center gap-3 border-t border-beige px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] lg:block lg:pt-3">
            <div className="min-w-0 flex-1 lg:flex lg:items-baseline lg:justify-between lg:gap-3">
              <span className="block truncate text-xs text-ink-soft lg:text-sm">{t('planner.total', { count: items.length })}</span>
              <span className="block font-medium whitespace-nowrap text-ink tabular-nums lg:text-lg" aria-live="polite">
                {formatUzs(total, t)}
              </span>
            </div>
            <div className="flex shrink-0 gap-2 lg:mt-2.5">
              <button type="button" onClick={addAll} disabled={!items.length} className="btn btn-primary min-w-0 flex-1 px-4 py-3 max-lg:text-xs">
                <BagIcon className="h-4 w-4 shrink-0" />
                {t('planner.addAll')}
              </button>
              <button
                type="button"
                onClick={() => setClearing(true)}
                disabled={!items.length}
                aria-label={t('planner.clear.title')}
                title={t('planner.clear.title')}
                className="btn btn-outline px-3.5 py-3"
              >
                <TrashIcon className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 hidden text-xs text-muted lg:block">{t(saved ? 'planner.saved' : 'planner.notSaved')}</p>
          </div>
        </aside>
      </div>

      <ConfirmModal
        open={clearing}
        onClose={() => setClearing(false)}
        onConfirm={() => {
          commit([]);
          select(null);
          setClearing(false);
        }}
        title={t('planner.clear.title')}
        text={t('planner.clear.text')}
        confirmLabel={t('planner.clear.confirm')}
        danger
      />
      <CartDock ref={cartDock} button={false} />
    </div>
  );
}

const Thumb = ({ product }) => (
  <ImageWithFallback src={product.thumbnail_url} alt="" showLabel={false} className="furn-tile h-12 w-12 shrink-0 rounded-lg" imgClassName="object-contain! p-0.5" />
);

const sizeText = (product, t) => {
  const s = spec(product);
  return t('interior.showroom.modal.cm', { value: [s.w, s.d, s.h].map((v) => Math.round(v * 100)).join(' × ') });
};

/** A length in metres; takes effect on Enter or when the field is left, not while "12" is still "1". */
function SizeField({ label, value, onCommit }) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const show = (v) => (i18n.resolvedLanguage === 'en' ? String(v) : String(v).replace('.', ','));
  const [draft, setDraft] = useState(null); // null = not being edited
  const commit = () => {
    if (draft === null) return;
    const n = parseSize(draft);
    if (n !== null) onCommit(n);
    setDraft(null);
  };
  return (
    <div>
      <div className="relative">
        <label htmlFor={id} className="absolute inset-y-0 left-3.5 flex items-center text-xs text-muted">
          {label}
        </label>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          aria-describedby={`${id}-r`}
          value={draft ?? show(value)}
          onFocus={(e) => e.target.select()}
          onChange={(e) => setDraft(e.target.value.replace(/[^\d.,]/g, '').slice(0, 5))}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
            if (e.key === 'Escape') setDraft(null);
          }}
          className="input-lux py-2 pr-3.5 pl-24 text-right text-base tabular-nums"
        />
      </div>
      <p id={`${id}-r`} className="sr-only mt-1 text-right text-xs text-muted lg:not-sr-only">
        {t('planner.range', { min: ROOM_MIN, max: ROOM_MAX })}
      </p>
    </div>
  );
}

function Catalog({ products, loading, onAdd }) {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage;
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const { categories } = useMemo(() => furnitureOptions(products), [products]);
  const list = useMemo(() => filterFurniture(products, { ...EMPTY_FURNITURE_FILTERS, q, category }), [products, q, category]);

  return (
    <>
      <div className="z-10 space-y-2 bg-surface px-3 pt-3 pb-2 lg:sticky lg:top-0">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
          <input type="search" value={q} maxLength={80} onChange={(e) => setQ(e.target.value)} aria-label={t('interior.catalog.search')} placeholder={t('interior.catalog.search')} className="input-lux py-2 pl-10 text-base sm:text-sm" />
        </div>
        {categories.length > 0 && (
          <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1" role="group" aria-label={t('interior.catalog.category')}>
            {['', ...categories].map((c) => (
              <button
                key={c || 'all'}
                type="button"
                aria-pressed={category === c}
                onClick={() => setCategory(c)}
                className={`min-h-9 shrink-0 rounded-full border px-3 text-xs transition-colors ${category === c ? 'border-ink bg-ink text-on-ink' : 'border-beige-dark text-ink-soft hover:border-ink/50'}`}
              >
                {t(c ? `interior.categories.${c}` : 'interior.catalog.all')}
              </button>
            ))}
          </div>
        )}
      </div>
      {loading ? (
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      ) : (
        <ul className="px-2 pb-2">
          {list.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => onAdd(p)}
                aria-label={t('planner.addNamed', { name: localized(p, 'name', lng) })}
                className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-ivory"
              >
                <Thumb product={p} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-ink">{localized(p, 'name', lng)}</span>
                  <span className="block truncate text-xs text-muted tabular-nums">{sizeText(p, t)}</span>
                  <span className="block text-xs font-medium text-ink tabular-nums">{formatUzs(p.price_uzs, t)}</span>
                </span>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-beige-dark text-ink">
                  <PlusIcon className="h-4 w-4" />
                </span>
              </button>
            </li>
          ))}
          {list.length === 0 && <li className="px-4 py-8 text-center text-sm text-muted">{t('interior.showroom.search.empty')}</li>}
        </ul>
      )}
    </>
  );
}

/** The chosen piece: turn it, recolour it, take it out. */
function SelectedCard({ item, onTurn, onPaint, onRemove, onClose }) {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage;
  const { product } = item;
  const variants = product.variants ?? [];
  const round = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-beige-dark text-ink transition-colors hover:border-ink';
  return (
    <section
      aria-label={localized(product, 'name', lng)}
      className="absolute inset-x-3 bottom-3 mx-auto max-w-md rounded-2xl border border-beige bg-surface p-2 shadow-lg shadow-black/10 sm:p-3"
    >
      <div className="hidden items-start gap-2 sm:flex">
        <div className="min-w-0 flex-1 pl-1">
          <h2 className="truncate font-sans text-sm font-medium text-ink">{localized(product, 'name', lng)}</h2>
          <p className="truncate text-xs text-muted tabular-nums">{sizeText(product, t)}</p>
        </div>
        <button type="button" onClick={onClose} aria-label={t('planner.deselect')} className="-mt-1 -mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:text-ink">
          <CloseIcon className="h-4 w-4" />
        </button>
      </div>
      <div className="flex items-center gap-2 sm:mt-2">
        <button type="button" onClick={() => onTurn(TURN)} aria-label={t('planner.turnLeft')} title={t('planner.turnLeft')} className={round}>
          <TurnLeftIcon className="h-5 w-5" />
        </button>
        <button type="button" onClick={() => onTurn(-TURN)} aria-label={t('planner.turnRight')} title={`${t('planner.turnRight')} (R)`} className={round}>
          <TurnRightIcon className="h-5 w-5" />
        </button>
        {variants.length > 0 && (
          <div className="flex min-w-0 flex-1 gap-2 overflow-x-auto px-1 py-1" role="group" aria-label={t('interior.showroom.modal.color')}>
            {[null, ...variants].map((v) => {
              const on = (v?.hex ?? null) === item.hex;
              const name = v ? variantName(v, lng) : t('interior.showroom.modal.original');
              return (
                <button
                  key={v?.hex ?? 'original'}
                  type="button"
                  aria-pressed={on}
                  aria-label={name}
                  title={name}
                  onClick={() => onPaint(v?.hex ?? null)}
                  className={`h-8 w-8 shrink-0 rounded-full border border-black/15 ${on ? 'shadow-[0_0_0_2px_var(--color-surface),0_0_0_3.5px_var(--color-ink)]' : ''}`}
                  style={v ? { backgroundColor: v.hex } : { background: 'conic-gradient(from 45deg, #e8dfd0, #b8975a, #4a4844, #e8dfd0)' }}
                />
              );
            })}
          </div>
        )}
        <button type="button" onClick={onRemove} aria-label={t('planner.remove')} title={`${t('planner.remove')} (Delete)`} className={`${round} ml-auto text-[#a2473c]`}>
          <TrashIcon className="h-5 w-5" />
        </button>
      </div>
    </section>
  );
}
