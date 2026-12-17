import { useTranslation } from 'react-i18next';

export default function Spinner({ fullPage = false, className = '' }) {
  const { t } = useTranslation();
  const ring = (
    <span
      role="status"
      aria-label={t('common.loading')}
      className={`inline-block h-8 w-8 animate-spin rounded-full border-2 border-beige border-t-gold ${className}`}
    />
  );
  if (!fullPage) return ring;
  return <div className="flex min-h-[60vh] items-center justify-center">{ring}</div>;
}
