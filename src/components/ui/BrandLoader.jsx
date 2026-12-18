import { useTranslation } from 'react-i18next';

/**
 * Full-screen loader shown while the session is being restored: nothing of
 * the site (or of the login page) renders before we know who the visitor is.
 * No router links here — it is shown above the routes.
 */
export default function BrandLoader() {
  const { t } = useTranslation();
  return (
    <div
      role="status"
      aria-label={t('common.loading')}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-6 bg-ivory"
    >
      <span className="font-serif text-2xl tracking-[0.28em] text-ink">
        {t('app.name')}
        <span className="text-gold">.</span>
      </span>
      <span className="relative block h-px w-28 overflow-hidden bg-beige">
        <span className="tour-indeterminate absolute inset-y-0 left-0 w-1/3 bg-gold" />
      </span>
    </div>
  );
}
