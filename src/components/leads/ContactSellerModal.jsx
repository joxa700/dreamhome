import { useTranslation } from 'react-i18next';
import Modal from '../ui/Modal';
import LeadForm from './LeadForm';
import ImageWithFallback from '../ui/ImageWithFallback';
import { sized } from '../../lib/images';
import { formatPrice, placeLabel } from '../../utils/format';

/** "Sotuvchi bilan bog'lanish" — a property inquiry for one listing. */
export default function ContactSellerModal({ property, open, onClose }) {
  const { t } = useTranslation();
  const p = property;

  return (
    <Modal open={open} onClose={onClose} size="max-w-xl" title={t('leads.modal.title')} subtitle={t('leads.modal.subtitle')}>
      {p && (
        <div className="space-y-6">
          <div className="flex items-center gap-4 rounded-2xl bg-ivory p-3">
            <ImageWithFallback
              src={sized(p.images?.[0]?.url ?? p.image, 240)}
              alt=""
              showLabel={false}
              className="h-14 w-20 shrink-0 rounded-xl"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-ink">{p.title}</p>
              <p className="truncate text-xs text-muted">
                {formatPrice(p.price, p.listing_type, t)} · {placeLabel(p)}
              </p>
            </div>
          </div>
          <LeadForm
            key={p.id}
            type="property_inquiry"
            propertyId={p.id}
            defaultMessage={t('leads.form.defaultMessage')}
            submitLabel={t('leads.modal.submit')}
            onDone={onClose}
            doneLabel={t('leads.success.close')}
          />
        </div>
      )}
    </Modal>
  );
}
