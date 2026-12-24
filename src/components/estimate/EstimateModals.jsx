import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import LeadForm from '../leads/LeadForm';
import ImageWithFallback from '../ui/ImageWithFallback';
import Modal from '../ui/Modal';
import { savedSummary, swapOptions } from '../../lib/estimate';
import { localized } from '../../lib/furniture';
import { ESTIMATE_TYPE } from '../../lib/leads';
import { formatUzs } from '../../utils/format';
import EstimateSummary from './EstimateSummary';

/** What to put in place of `line`: the same kind of furniture first. */
export function SwapModal({ line, products, onPick, onClose }) {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage;
  const options = line ? swapOptions(products, line.product) : [];
  const groups = [
    ['similar', options.filter((o) => o.similar)],
    ['other', options.filter((o) => !o.similar)],
  ].filter(([, list]) => list.length);

  return (
    <Modal
      open={Boolean(line)}
      onClose={onClose}
      size="max-w-2xl"
      title={t('estimate.swap.title')}
      subtitle={line && t('estimate.swap.subtitle', { name: localized(line.product, 'name', lng), price: formatUzs(line.product.price_uzs, t) })}
    >
      <div className="space-y-6">
        {groups.map(([group, list]) => (
          <section key={group}>
            <h3 className="font-sans text-sm font-medium text-ink-soft">{t(`estimate.swap.${group}`)}</h3>
            <ul className="mt-2 divide-y divide-beige">
              {list.map(({ product: p }) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => onPick(p)}
                    className="flex w-full items-center gap-4 rounded-xl py-2.5 text-left transition-colors hover:bg-ivory focus-visible:outline-2 focus-visible:outline-gold sm:px-2"
                  >
                    <ImageWithFallback src={p.thumbnail_url} alt="" showLabel={false} className="furn-tile h-14 w-14 shrink-0 rounded-xl" imgClassName="object-contain! p-1" />
                    <span className="min-w-0 flex-1 sm:flex sm:items-baseline sm:justify-between sm:gap-4">
                      <span className="block text-sm font-medium text-ink">{localized(p, 'name', lng)}</span>
                      <span className="block text-sm whitespace-nowrap text-ink-soft tabular-nums">{formatUzs(p.price_uzs, t)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Modal>
  );
}

function SendForm({ property, summary, onSend, onClose }) {
  const { t } = useTranslation();
  // After sending, the figures are the server's: it priced everything again.
  const [saved, setSaved] = useState(null);
  const send = async (form) => {
    const res = await onSend(form);
    if (res?.estimate) setSaved(savedSummary(res));
    return res;
  };
  return (
    <div className="space-y-6">
      <EstimateSummary summary={saved ?? summary} className="rounded-2xl bg-ivory p-4 sm:p-5" />
      <LeadForm
        type={ESTIMATE_TYPE}
        propertyId={property.id}
        messagePlaceholder={t('estimate.send.placeholder')}
        submitLabel={t('estimate.send.submit')}
        send={send}
        onDone={onClose}
        doneLabel={t('leads.success.close')}
      />
    </div>
  );
}

/** Name and phone, then the estimate goes to the team (send-lead → Telegram). */
export function SendModal({ open, onClose, ...props }) {
  const { t } = useTranslation();
  return (
    <Modal open={open} onClose={onClose} size="max-w-xl" title={t('estimate.send.title')} subtitle={t('estimate.send.subtitle')}>
      <SendForm onClose={onClose} {...props} />
    </Modal>
  );
}
