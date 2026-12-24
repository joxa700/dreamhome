import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import CartDock from '../interior/CartDock';
import { DiscountTag, OldPrice } from '../interior/BundleCard';
import { QtyStepper } from '../showroom/CartPanel';
import ImageWithFallback from '../ui/ImageWithFallback';
import { BagIcon, CheckIcon, ChevronDownIcon, CompareIcon, LayersIcon, SendIcon, TrashIcon } from '../ui/Icons';
import { useToast } from '../ui/Toast';
import { useCart } from '../../context/CartContext';
import { fetchBundles } from '../../lib/bundles';
import {
  buildPackages,
  furnitureTotals,
  lineListPrice,
  linePrice,
  refreshLines,
  removeLine,
  roomPlan,
  ROOMS,
  setLineQty,
  splitBundle,
  summarize,
  swapLine,
} from '../../lib/estimate';
import { fetchExchangeRate } from '../../lib/exchangeRate';
import { fetchShowroomProducts, localized } from '../../lib/furniture';
import { sendEstimate } from '../../lib/leads';
import { formatUzs } from '../../utils/format';
import { SendModal, SwapModal } from './EstimateModals';
import EstimateSummary from './EstimateSummary';

const loadCatalogue = async () => {
  // Bundles are an extra (migration 015): without them the pieces are sold one by one.
  const [products, bundles] = await Promise.all([fetchShowroomProducts(), fetchBundles().catch(() => null)]);
  return { products, bundles: bundles ?? [] };
};

function PackageCard({ code, lines, edited, selected, onSelect }) {
  const { t } = useTranslation();
  const { total, discount } = furnitureTotals(lines);
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`relative flex flex-col rounded-2xl border p-4 text-left transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold sm:p-5 ${
        selected ? 'border-ink bg-surface ring-1 ring-ink' : 'border-beige bg-surface hover:border-ink/40'
      }`}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="font-serif text-xl text-ink">{t(`estimate.package.${code}.name`)}</span>
        <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${selected ? 'border-ink bg-ink text-on-ink' : 'border-beige-dark'}`} aria-hidden>
          {selected && <CheckIcon className="h-3 w-3" />}
        </span>
      </span>
      <span className="mt-1.5 text-sm leading-relaxed text-ink-soft">{t(`estimate.package.${code}.text`)}</span>
      <span className="mt-auto pt-4">
        <span className="block font-medium whitespace-nowrap text-ink tabular-nums">{formatUzs(total, t)}</span>
        <span className="mt-0.5 block min-h-4 text-xs text-muted tabular-nums">
          {edited ? t('estimate.edited') : discount > 0 && t('estimate.saves', { price: formatUzs(discount, t) })}
        </span>
      </span>
    </button>
  );
}

function Line({ line, onQty, onSwap, onSplit, onRemove }) {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage;
  const { product, bundle, qty } = line;
  const name = localized(bundle ?? product, 'name', lng);
  const price = bundle ? bundle.price : product.price_uzs;
  const action = 'inline-flex min-h-9 items-center gap-1.5 text-xs font-medium text-gold-dark transition-colors hover:text-ink';
  return (
    <li className="flex gap-3.5 py-4">
      <ImageWithFallback
        src={bundle ? bundle.items[0]?.product.thumbnail_url : product.thumbnail_url}
        alt=""
        showLabel={false}
        className="furn-tile h-16 w-16 shrink-0 rounded-xl sm:h-20 sm:w-20"
        imgClassName="object-contain! p-1"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-snug font-medium text-ink">
            {name}
            {bundle && <DiscountTag percent={bundle.discount_percent} />}
          </p>
          <button
            type="button"
            onClick={onRemove}
            aria-label={t('estimate.remove', { name })}
            className="-mt-2 -mr-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-ivory hover:text-[#a2473c]"
          >
            <TrashIcon className="h-4 w-4" />
          </button>
        </div>
        {bundle && (
          <p className="mt-0.5 text-xs leading-relaxed text-muted">
            {bundle.items.map((i) => localized(i.product, 'name', lng) + (i.qty > 1 ? ` ×${i.qty}` : '')).join(', ')}
          </p>
        )}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <QtyStepper size="sm" value={qty} onChange={onQty} label={t('estimate.qty', { name })} />
          <div className="ml-auto text-right">
            {bundle && <OldPrice value={lineListPrice(line)} className="block text-[0.7rem]" />}
            <p className="text-sm font-medium whitespace-nowrap text-ink tabular-nums">{formatUzs(linePrice(line), t)}</p>
            {qty > 1 && <p className="text-[0.7rem] text-muted tabular-nums">{t('interior.cart.each', { price: formatUzs(price, t) })}</p>}
          </div>
        </div>
        {bundle ? (
          <button type="button" onClick={onSplit} className={`${action} mt-1 text-left`}>
            <LayersIcon className="h-4 w-4 shrink-0" />
            {t('estimate.split')}
          </button>
        ) : (
          <button type="button" onClick={onSwap} aria-label={t('estimate.swap.label', { name })} className={`${action} mt-1`}>
            <CompareIcon className="h-4 w-4 shrink-0" />
            {t('estimate.swap.button')}
          </button>
        )}
      </div>
    </li>
  );
}

/**
 * "Jihozlash smetasi" on a listing page: three packages for its number of
 * rooms, each open to changes, and what the home costs with them.
 * Renders nothing until (and unless) the catalogue can furnish a home;
 * `onReady` tells the page that there is something to link to.
 */
export default function FurnishingEstimate({ property, onReady }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { addMany } = useCart();
  const cartDock = useRef(null);
  const [products, setProducts] = useState([]);
  const [packages, setPackages] = useState([]); // [] while loading, or when there is nothing to offer
  const [exchange, setExchange] = useState({ ready: false, rate: null });
  const [selected, setSelected] = useState('comfort');
  const [drafts, setDrafts] = useState({}); // package code → lines the visitor has changed
  const [swapping, setSwapping] = useState(null); // line key
  const [sending, setSending] = useState(false);

  const rooms = Number(property.bedrooms);
  useEffect(() => {
    let alive = true;
    Promise.all([loadCatalogue(), fetchExchangeRate().catch(() => ({ ready: true, rate: null }))])
      .then(([cat, ex]) => {
        if (!alive) return;
        setExchange(ex);
        setProducts(cat.products);
        setPackages(buildPackages(rooms, cat.products, cat.bundles));
      })
      .catch(() => {}); // an extra: the listing itself is already on screen
    return () => {
      alive = false;
    };
  }, [rooms]);

  const plan = roomPlan(rooms);
  const shown = packages.length > 0;
  useEffect(() => {
    if (shown) onReady?.();
  }, [shown, onReady]);

  const closeSwap = useCallback(() => setSwapping(null), []);
  const closeSend = useCallback(() => setSending(false), []);

  if (!shown) return null;

  const current = packages.find((p) => p.code === selected) ?? packages[0];
  const edited = Boolean(drafts[current.code]);
  const lines = drafts[current.code] ?? current.lines;
  const summary = summarize(property, lines, exchange.rate);
  const groups = ROOMS.map((room) => ({ room, list: lines.filter((l) => l.room === room) })).filter((g) => g.list.length);

  /** `next` is null when a change would pass 10 pieces of one product. */
  const change = (next) => {
    if (!next) return toast.show(t('estimate.errors.tooMany'));
    return setDrafts((d) => ({ ...d, [current.code]: next }));
  };
  const reset = () => setDrafts(({ [current.code]: _dropped, ...rest }) => rest);

  const toCart = () => {
    const left = addMany(lines.map((l) => ({ product: l.product, bundle: l.bundle, variant: null, qty: l.qty })));
    toast.show(left ? t('planner.toast.partly', { count: left }) : t('planner.toast.inCart', { count: summary.furniture.pieces }));
    cartDock.current?.open();
  };

  const send = async (form) => {
    try {
      return await sendEstimate({ ...form, lines, packageCode: current.code, edited });
    } catch (err) {
      // Something has left the shop since the page was opened: show what is left of the estimate.
      if (err.code === 'estimate_changed') {
        const fresh = await loadCatalogue().catch(() => null);
        if (fresh) {
          // Not built anew: the visitor keeps the estimate they are looking at.
          const refresh = (list) => refreshLines(list, fresh.products, fresh.bundles);
          setProducts(fresh.products);
          setPackages((list) => list.map((p) => ({ ...p, lines: refresh(p.lines) })));
          setDrafts((d) => Object.fromEntries(Object.entries(d).map(([code, list]) => [code, refresh(list)])));
          if (!refresh(lines).length) setSending(false);
        }
      }
      throw err;
    }
  };

  const roomName = (room) => t(`estimate.room.${room}`) + (plan[room] > 1 ? ` × ${plan[room]}` : '');

  return (
    <section id="furnishing" className="scroll-mt-28">
      <h2 className="text-2xl sm:text-3xl">{t('estimate.title')}</h2>
      <p className="mt-3 max-w-2xl leading-relaxed text-ink-soft">
        {t('estimate.intro', {
          rooms: t('property.rooms', { count: rooms }),
          plan: ['living', 'bedroom', 'kitchen', 'office'].filter((r) => plan[r]).map((r) => roomName(r).toLowerCase()).join(', '),
        })}
        {plan.capped && ` ${t('estimate.capped', { count: plan.bedroom })}`}
      </p>

      <div role="radiogroup" aria-label={t('estimate.packages')} className="mt-6 grid gap-3 sm:grid-cols-3">
        {packages.map((p) => (
          <PackageCard
            key={p.code}
            code={p.code}
            lines={drafts[p.code] ?? p.lines}
            edited={Boolean(drafts[p.code])}
            selected={p.code === current.code}
            onSelect={() => setSelected(p.code)}
          />
        ))}
      </div>

      <div className="card-lux mt-4 overflow-hidden">
        {groups.length === 0 ? (
          <div className="flex flex-col items-center gap-5 px-6 py-10 text-center">
            <p className="text-sm text-ink-soft">{t('estimate.empty')}</p>
            <button type="button" onClick={reset} className="btn btn-outline">
              {t('estimate.reset')}
            </button>
          </div>
        ) : (
          <div className="divide-y divide-beige">
            {groups.map(({ room, list }, i) => {
              const sum = furnitureTotals(list);
              return (
                <details key={room} open={i === 0} className="group">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 transition-colors hover:bg-ivory sm:px-6 [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0 flex-1 font-medium text-ink">
                      {roomName(room)}
                      <span className="ml-2 text-xs font-normal whitespace-nowrap text-muted">{t('interior.cart.count', { count: sum.pieces })}</span>
                    </span>
                    <span className="text-sm whitespace-nowrap text-ink-soft tabular-nums">{formatUzs(sum.total, t)}</span>
                    <ChevronDownIcon className="h-4 w-4 shrink-0 text-muted transition-transform duration-300 group-open:rotate-180" />
                  </summary>
                  <ul className="divide-y divide-beige border-t border-beige px-4 sm:px-6">
                    {list.map((l) => (
                      <Line
                        key={l.key}
                        line={l}
                        onQty={(qty) => change(setLineQty(lines, l.key, qty))}
                        onSwap={() => setSwapping(l.key)}
                        onSplit={() => change(splitBundle(lines, l.key))}
                        onRemove={() => change(removeLine(lines, l.key))}
                      />
                    ))}
                  </ul>
                </details>
              );
            })}
          </div>
        )}
      </div>
      {edited && groups.length > 0 && (
        <button type="button" onClick={reset} className="link-underline mt-3 inline-flex min-h-9 items-center text-sm text-gold-dark hover:text-ink">
          {t('estimate.reset')}
        </button>
      )}

      {groups.length > 0 && (
        <div className="mt-6 rounded-3xl bg-beige/50 p-5 sm:p-7">
          <EstimateSummary summary={summary} />
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <button type="button" onClick={toCart} className="btn btn-primary py-3.5">
              <BagIcon className="h-4 w-4" />
              {t('estimate.toCart')}
            </button>
            {/* Before migration 017 there is nowhere to save an estimate. */}
            {exchange.ready && (
              <button type="button" onClick={() => setSending(true)} className="btn btn-outline py-3.5">
                <SendIcon className="h-4 w-4" />
                {t('estimate.send.button')}
              </button>
            )}
          </div>
        </div>
      )}

      <SwapModal
        line={lines.find((l) => l.key === swapping && l.product) ?? null}
        products={products}
        onClose={closeSwap}
        onPick={(product) => {
          change(swapLine(lines, swapping, product));
          closeSwap();
        }}
      />
      <SendModal open={sending} onClose={closeSend} property={property} summary={summary} onSend={send} />
      <CartDock ref={cartDock} button={false} />
    </section>
  );
}
