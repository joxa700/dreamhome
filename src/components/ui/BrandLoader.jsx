import { useTranslation } from 'react-i18next';
import LogoSvg from '../brand/LogoSvg';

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
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-7 bg-[#0b0a09]"
    >
      <LogoSvg className="h-10 w-auto text-[#faf8f3] sm:h-12" />
      <span className="relative block h-px w-28 overflow-hidden bg-white/15">
        <span className="tour-indeterminate absolute inset-y-0 left-0 w-1/3 bg-gold" />
      </span>
    </div>
  );
}
