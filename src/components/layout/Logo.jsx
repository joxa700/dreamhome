import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export default function Logo({ className = '', onClick }) {
  const { t } = useTranslation();
  return (
    <Link
      to="/"
      onClick={onClick}
      className={`font-serif text-xl tracking-[0.28em] text-ink transition-opacity hover:opacity-80 sm:text-[1.35rem] ${className}`}
    >
      {t('app.name')}
      <span className="text-gold">.</span>
    </Link>
  );
}
