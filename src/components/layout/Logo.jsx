import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import LogoSvg from '../brand/LogoSvg';

/** tone: 'dark' (ink, for light grounds) | 'light' (ivory, for dark / video grounds). */
export default function Logo({ className = '', onClick, to = '/', tone = 'dark', size = 'h-8 sm:h-9' }) {
  const { t } = useTranslation();
  return (
    <Link
      to={to}
      onClick={onClick}
      aria-label={t('app.name')}
      className={`inline-flex shrink-0 transition-opacity hover:opacity-80 ${className}`}
    >
      <LogoSvg className={`${size} w-auto ${tone === 'light' ? 'text-ivory' : 'text-[#1c1b19]'}`} />
    </Link>
  );
}
