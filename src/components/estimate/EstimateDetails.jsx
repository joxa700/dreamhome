import { useTranslation } from 'react-i18next';
import { OrderItems } from '../orders/OrderParts';
import { ChevronDownIcon } from '../ui/Icons';
import { savedSummary } from '../../lib/estimate';
import { formatUzs } from '../../utils/format';
import EstimateSummary from './EstimateSummary';

/** A sent estimate inside a lead (seller and admin): one line, the rest on demand. */
export default function EstimateDetails({ lead }) {
  const { t } = useTranslation();
  const { estimate } = lead;
  const name = estimate.package && t(`estimate.package.${estimate.package}.name`);
  return (
    <details className="group mt-4 rounded-2xl border border-beige">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 text-ink">
          {[name, estimate.edited && t('estimate.edited')].filter(Boolean).join(', ')}
          <span className="mt-0.5 block font-medium tabular-nums">{formatUzs(lead.total_uzs, t)}</span>
        </span>
        <ChevronDownIcon className="h-4 w-4 shrink-0 text-muted transition-transform duration-300 group-open:rotate-180" />
      </summary>
      <div className="space-y-4 border-t border-beige p-4">
        <OrderItems order={lead} />
        <EstimateSummary summary={savedSummary(lead)} className="rounded-2xl bg-ivory p-4" />
      </div>
    </details>
  );
}
