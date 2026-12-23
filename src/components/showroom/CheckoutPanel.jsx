import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Alert, SubmitButton, TextField } from '../ui/FormControls';
import { BagIcon, ReceiptIcon } from '../ui/Icons';
import { useToast } from '../ui/Toast';
import { PhoneField, validateUzPhone } from '../leads/LeadForm';
import { BundleParts, Drawer, DrawerHeader, VariantTag } from './CartPanel';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { localized } from '../../lib/furniture';
import { ADDRESS_MAX, ADDRESS_MIN, leadErrorKey, leadFieldKey, MESSAGE_MAX, phoneDigits, phoneE164, sendOrder } from '../../lib/leads';
import { formatDateTime, formatUzs } from '../../utils/format';
import { compactErrors, tError, validateFullName } from '../../utils/validation';
import { EASE_LUX } from '../Page';

/*
 * The smart kiosk's checkout: order summary, name, +998 phone, delivery
 * address, comment → send-lead (type furniture_order). The server prices
 * the order itself; on success its answer is "printed" as a receipt that
 * slides out of the kiosk's slot, with confetti. Demo: no payment is taken.
 */

const CONFETTI_COLORS = ['#b8975a', '#d9b26a', '#e8dfd0', '#1f1f1f', '#5c9a6b', '#c18f72'];

function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 70 }, (_, i) => ({
        id: i,
        x: Math.random() * 100,
        delay: Math.random() * 0.5,
        dur: 1.8 + Math.random() * 1.4,
        rot: (Math.random() - 0.5) * 720,
        drift: (Math.random() - 0.5) * 120,
        w: 5 + Math.random() * 6,
        h: 8 + Math.random() * 8,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        round: Math.random() < 0.3,
      })),
    []
  );
  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-hidden>
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          className="absolute top-0 block"
          style={{ left: `${p.x}%`, width: p.w, height: p.round ? p.w : p.h, backgroundColor: p.color, borderRadius: p.round ? '50%' : 2 }}
          initial={{ y: -30, x: 0, rotate: 0, opacity: 1 }}
          animate={{ y: 720, x: p.drift, rotate: p.rot, opacity: [1, 1, 0] }}
          transition={{ duration: p.dur, delay: p.delay, ease: [0.2, 0.6, 0.4, 1] }}
        />
      ))}
    </div>
  );
}

/** The paper: slides out from under the slot, line by line. */
function Receipt({ order, lng }) {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const qty = order.items.reduce((n, it) => n + it.qty, 0);
  return (
    <div className="relative mx-auto w-full max-w-[21rem]">
      {/* the kiosk's slot */}
      <div className="relative z-10 mx-auto h-4 w-[88%] rounded-full bg-band shadow-[inset_0_2px_4px_rgb(0_0_0/0.6)]">
        <span className="absolute inset-x-3 -top-1 h-[3px] rounded-full bg-gold" />
      </div>
      <div className="-mt-2 overflow-hidden px-[6%] pb-2 [filter:drop-shadow(0_10px_12px_rgb(31_31_31/0.16))]">
        <motion.div
          initial={reduced ? false : { y: '-100%' }}
          animate={{ y: 0 }}
          transition={{ duration: 2.2, ease: [0.45, 0, 0.2, 1] }}
          className="receipt-paper theme-light relative bg-[#fffdf8] px-5 pt-6 font-mono text-[0.72rem] leading-relaxed text-ink"
        >
          <p className="text-center font-serif text-base tracking-wide">{t('interior.brand')}</p>
          <p className="text-center text-[0.65rem] text-muted">{t('interior.checkout.receipt.kiosk')}</p>
          <div className="my-3 border-t border-dashed border-beige-dark" />
          <div className="flex justify-between gap-3">
            <span className="text-muted">{t('interior.checkout.receipt.number')}</span>
            <span>#{order.id.slice(0, 8).toUpperCase()}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-muted">{t('interior.checkout.receipt.date')}</span>
            <span>{formatDateTime(order.created_at, lng)}</span>
          </div>
          <div className="my-3 border-t border-dashed border-beige-dark" />
          <ul className="space-y-2">
            {order.items.map((it, i) => (
              <li key={`${it.product_id}-${it.variant_hex}-${i}`}>
                <p className="font-sans text-[0.78rem] font-medium">{it.label}</p>
                {it.variantTag}
                <div className="flex justify-between gap-3">
                  <span className="text-muted">
                    {it.qty} × {formatUzs(it.price, t)}
                  </span>
                  <span>{formatUzs(it.price * it.qty, t)}</span>
                </div>
              </li>
            ))}
          </ul>
          <div className="my-3 border-t border-dashed border-beige-dark" />
          <div className="flex items-baseline justify-between gap-3 font-sans">
            <span className="text-sm">{t('interior.checkout.receipt.total', { count: qty })}</span>
            <span className="text-base font-semibold tabular-nums">{formatUzs(order.total_uzs, t)}</span>
          </div>
          <p className="mt-4 rounded-md border border-dashed border-gold-dark px-2 py-1.5 text-center text-[0.65rem] text-gold-dark">
            {t('interior.checkout.demo')}
          </p>
          {/* a decorative barcode */}
          <div className="mt-4 flex h-8 items-stretch justify-center gap-[2px]" aria-hidden>
            {order.id
              .replace(/-/g, '')
              .split('')
              .map((c, i) => (
                <span key={i} className="bg-ink" style={{ width: (parseInt(c, 16) % 3) + 1 }} />
              ))}
          </div>
          <p className="mt-3 text-center text-[0.65rem] text-muted">{t('interior.checkout.receipt.thanks')}</p>
        </motion.div>
      </div>
    </div>
  );
}

/** `page`: opened from the catalogue, not from the kiosk in the 3D hall. */
export default function CheckoutPanel({ open, onClose, onOrdered, page = false }) {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage;
  const toast = useToast();
  const { profile } = useAuth();
  const { lines, count, total, clear, removeProducts, removeBundles } = useCart();
  const reduced = useReducedMotion();
  const formRef = useRef(null);
  const ids = { address: useId(), comment: useId(), honeypot: useId() };

  const [name, setName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(phoneE164(profile?.phone) ? phoneDigits(profile.phone) : '');
  const [address, setAddress] = useState('');
  const [comment, setComment] = useState('');
  const [website, setWebsite] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState(null); // the printed receipt

  // A fresh panel each time: the receipt only lives until it is closed.
  useEffect(() => {
    if (open) return;
    setOrder(null);
    setServerError('');
    setErrors({});
  }, [open]);

  const clearError = (field) => {
    setErrors((e) => ({ ...e, [field]: null }));
    setServerError('');
  };

  const submit = async (e) => {
    e.preventDefault();
    const a = address.trim();
    const found = compactErrors({
      name: validateFullName(name),
      phone: validateUzPhone(phone),
      address: !a ? 'validation.required' : a.length < ADDRESS_MIN ? 'interior.checkout.errors.addressShort' : a.length > ADDRESS_MAX ? 'interior.checkout.errors.addressLong' : null,
      comment: comment.length > MESSAGE_MAX ? 'leads.errors.messageLong' : null,
    });
    setErrors(found);
    setServerError('');
    if (Object.keys(found).length) {
      formRef.current?.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }
    setLoading(true);
    const snapshot = lines;
    try {
      const res = await sendOrder({ name: name.trim(), phone: phoneE164(phone), address: a, message: comment.trim(), lines: snapshot, website });
      if (!res?.items) {
        // honeypot answer: nothing was saved, show nothing special
        setServerError(t('leads.errors.generic'));
        return;
      }
      // The receipt is the server's (its prices), in the visitor's language.
      const local = new Map(snapshot.map((l) => [`${l.product_id}|${l.variant?.hex?.toLowerCase() ?? ''}`, l]));
      setOrder({
        id: res.id,
        created_at: res.created_at,
        total_uzs: res.total_uzs,
        items: res.items.map((it) => {
          const l = local.get(`${it.product_id}|${it.variant_hex ?? ''}`);
          return {
            ...it,
            label: l ? localized(l, 'name', lng) : it[`name_${lng}`] || it.name,
            variantTag: it.bundle_id ? (
              <p className="text-muted">{t('bundles.inBundle', { name: it[`bundle_${lng}`] || it.bundle, percent: it.discount_percent })}</p>
            ) : (
              <VariantTag variant={l?.variant ?? (it.variant_hex ? { hex: it.variant_hex, name_uz: it.variant } : null)} lng={lng} />
            ),
          };
        }),
      });
      clear();
      setComment('');
      onOrdered?.();
      toast.show(t('interior.checkout.toast'));
    } catch (err) {
      if (err.code === 'bundle_unavailable' && err.bundles?.length) removeBundles(err.bundles);
      // A send-lead from before the bundles does not know their lines.
      if (err.fields?.items && snapshot.some((l) => l.bundle_id)) {
        setServerError(t('interior.checkout.errors.bundlesOff'));
        return;
      }
      if (err.code === 'product_unavailable' && err.products?.length) removeProducts(err.products);
      if (err.fields) {
        setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, code]) => [k === 'message' ? 'comment' : k, leadFieldKey(code)])));
      }
      setServerError(t(leadErrorKey(err.code)));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Drawer open={open} onClose={onClose} label={t('interior.checkout.title')} wide>
      <DrawerHeader
        eyebrow={t(page ? 'interior.brand' : 'interior.kiosk.title')}
        title={order ? t('interior.checkout.done.title') : t('interior.checkout.title')}
        onClose={onClose}
      />
      <div className="relative flex-1 overflow-y-auto">
        <AnimatePresence mode="wait" initial={false}>
          {order ? (
            <motion.div
              key="done"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="relative px-5 pt-6 pb-8 sm:px-6"
              role="status"
            >
              {!reduced && <Confetti />}
              <Receipt order={order} lng={lng} />
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: reduced ? 0 : 1.9, duration: 0.5, ease: EASE_LUX }}
                className="mt-7 text-center"
              >
                <p className="font-serif text-2xl leading-snug text-ink">{t('interior.checkout.done.thanks')}</p>
                <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-ink-soft">{t('interior.checkout.done.text')}</p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <button type="button" onClick={onClose} className="btn btn-primary" data-autofocus>
                    {t(page ? 'interior.cart.continue' : 'interior.checkout.done.back')}
                  </button>
                  <Link to={`/${profile?.role ?? 'buyer'}/orders`} className="btn btn-outline">
                    {t(profile?.role === 'admin' ? 'admin.orders.title' : 'orders.mine.title')}
                  </Link>
                </div>
              </motion.div>
            </motion.div>
          ) : lines.length === 0 ? (
            <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center px-8 py-14 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full border border-beige-dark text-gold-dark">
                <BagIcon className="h-6 w-6" />
              </span>
              <p className="mt-5 font-serif text-xl text-ink">{t('interior.checkout.empty.title')}</p>
              <p className="mt-2 max-w-xs text-sm leading-relaxed text-ink-soft">{t(page ? 'interior.cart.empty.textPage' : 'interior.checkout.empty.text')}</p>
              <button type="button" onClick={onClose} className="btn btn-outline mt-7" data-autofocus>
                {t(page ? 'interior.cart.continue' : 'interior.cart.back')}
              </button>
            </motion.div>
          ) : (
            <motion.form
              key="form"
              ref={formRef}
              onSubmit={submit}
              noValidate
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, y: -8 }}
              className="relative space-y-5 px-5 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6"
            >
              {/* order summary */}
              <section className="rounded-2xl border border-beige bg-ivory/70">
                <p className="flex items-center gap-2 border-b border-beige px-4 py-2.5 text-xs font-medium text-ink-soft">
                  <ReceiptIcon className="h-4 w-4 text-gold-dark" />
                  {t('interior.checkout.summary', { count })}
                </p>
                <ul className="max-h-48 divide-y divide-beige overflow-y-auto">
                  {lines.map((l) => (
                    <li key={l.key} className="flex items-start justify-between gap-3 px-4 py-2.5 text-sm">
                      <div className="min-w-0">
                        <p className="truncate text-ink">{localized(l, 'name', lng)}</p>
                        {l.bundle_id ? <BundleParts line={l} lng={lng} /> : <VariantTag variant={l.variant} lng={lng} />}
                      </div>
                      <p className="shrink-0 text-right tabular-nums">
                        <span className="text-xs text-muted">{l.qty} × </span>
                        {formatUzs(l.price, t)}
                      </p>
                    </li>
                  ))}
                </ul>
                <div className="flex items-baseline justify-between gap-3 border-t border-beige px-4 py-3">
                  <span className="text-sm text-ink-soft">{t('interior.cart.total')}</span>
                  <span className="font-serif text-xl text-ink tabular-nums">{formatUzs(total, t)}</span>
                </div>
              </section>

              <Alert>{serverError}</Alert>

              <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                  label={t('leads.form.name')}
                  autoComplete="name"
                  placeholder={t('leads.form.namePlaceholder')}
                  value={name}
                  maxLength={80}
                  onChange={(e) => {
                    setName(e.target.value);
                    clearError('name');
                  }}
                  error={tError(t, errors.name)}
                  data-autofocus
                />
                <PhoneField
                  label={t('leads.form.phone')}
                  value={phone}
                  onChange={(v) => {
                    setPhone(v);
                    clearError('phone');
                  }}
                  error={tError(t, errors.phone)}
                />
              </div>

              <Area
                id={ids.address}
                label={t('interior.checkout.address')}
                placeholder={t('interior.checkout.addressPlaceholder')}
                value={address}
                max={ADDRESS_MAX}
                rows={2}
                autoComplete="street-address"
                error={tError(t, errors.address)}
                onChange={(v) => {
                  setAddress(v);
                  clearError('address');
                }}
              />
              <Area
                id={ids.comment}
                label={t('interior.checkout.comment')}
                placeholder={t('interior.checkout.commentPlaceholder')}
                value={comment}
                max={MESSAGE_MAX}
                rows={2}
                optional={t('interior.checkout.optional')}
                error={tError(t, errors.comment)}
                onChange={(v) => {
                  setComment(v);
                  clearError('comment');
                }}
              />

              {/* Honeypot: hidden from people and screen readers, bots fill it in. */}
              <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
                <label htmlFor={ids.honeypot}>{t('leads.form.honeypot')}</label>
                <input
                  id={ids.honeypot}
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>

              <p className="rounded-xl border border-[#d9cfb4] bg-[#f7f2e6] px-4 py-3 text-xs leading-relaxed text-[#5e4d28]">
                <span className="font-medium">{t('interior.checkout.demo')}</span> {t('interior.checkout.demoText')}
              </p>

              <SubmitButton loading={loading}>
                {t('interior.checkout.submit')} · {formatUzs(total, t)}
              </SubmitButton>
              <p className="text-center text-xs leading-relaxed text-muted">{t('leads.form.consent')}</p>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </Drawer>
  );
}

function Area({ id, label, value, onChange, max, error, optional, ...props }) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="block text-sm font-medium text-ink-soft">
          {label}
          {optional && <span className="ml-1.5 font-normal text-muted">{optional}</span>}
        </label>
        <span className={`text-xs tabular-nums ${value.length > max ? 'text-[#b4483c]' : 'text-muted'}`}>
          {value.length}/{max}
        </span>
      </div>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="input-lux resize-y"
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={error ? `${id}-err` : undefined}
        {...props}
      />
      {error && (
        <p id={`${id}-err`} role="alert" className="mt-1.5 text-[0.8rem] text-[#b4483c]">
          {error}
        </p>
      )}
    </div>
  );
}
