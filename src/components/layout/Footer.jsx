import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Logo from './Logo';
import { useAuth } from '../../context/AuthContext';

export default function Footer() {
  const { t } = useTranslation();
  const { session } = useAuth();
  const year = new Date().getFullYear();

  const columns = [
    {
      title: t('footer.explore'),
      links: [
        { to: '/properties?listing=sale', label: t('footer.buy') },
        { to: '/properties?listing=rent', label: t('footer.rent') },
        { to: '/contact?type=sell', label: t('footer.sell') },
        { to: '/interior/catalog', label: t('interior.catalog.title') },
      ],
    },
    {
      title: t('footer.company'),
      links: [
        { to: '/about', label: t('nav.about') },
        { to: '/contact', label: t('nav.contact') },
        { to: '/properties', label: t('nav.properties') },
      ],
    },
  ];

  return (
    <footer className="mt-auto border-t border-beige bg-surface">
      {/* Guests only see the auth pages: the site map would lead them back to login. */}
      {session && (
        <div className="container-lux grid gap-12 py-16 md:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr] lg:py-20">
          <div className="max-w-sm">
            <Logo />
            <p className="mt-5 text-sm leading-relaxed text-ink-soft">{t('footer.tagline')}</p>
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <h3 className="eyebrow mb-5 font-sans">{col.title}</h3>
              <ul className="space-y-3">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      to={link.to}
                      className="link-underline text-sm text-ink-soft transition-colors hover:text-ink"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div>
            <h3 className="eyebrow mb-5 font-sans">{t('footer.contactTitle')}</h3>
            <ul className="space-y-3 text-sm text-ink-soft">
              <li>{t('footer.address')}</li>
              <li>{t('footer.hours')}</li>
            </ul>
          </div>
        </div>
      )}

      <div className={session ? 'border-t border-beige' : ''}>
        <div className="container-lux flex flex-col items-center justify-between gap-2 py-6 text-xs text-muted sm:flex-row">
          <p>
            © {year} {t('app.name')}. {t('footer.rights')}
          </p>
          <p>{t('app.tagline')}</p>
        </div>
      </div>
    </footer>
  );
}
