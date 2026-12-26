import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useAuth, roleHome } from '../../context/AuthContext';
import Logo from './Logo';
import LanguageSwitcher from './LanguageSwitcher';
import ThemeToggle from './ThemeToggle';
import UserMenu, { Avatar } from './UserMenu';
import { CloseIcon, CompareIcon, MenuIcon, PlusIcon } from '../ui/Icons';
import { compareList } from '../../lib/localList';
import { EASE_LUX } from '../Page';
import { withNext } from '../../lib/authRedirect';
import { AUTH_PATHS } from '../../layouts/AuthShell';
import { afterPaint } from '../../lib/afterPaint';

export const NAV_LINKS = [
  { to: '/', key: 'nav.home', end: true },
  { to: '/properties', key: 'nav.properties' },
  { to: '/interior', key: 'nav.interior' },
  { to: '/about', key: 'nav.about' },
  { to: '/contact', key: 'nav.contact' },
];

export const ADD_PROPERTY_PATH = '/seller/properties/new';

export default function Navbar() {
  const { t } = useTranslation();
  const { session, profile, user, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isSeller = profile?.role === 'seller';
  const compareCount = compareList.use().length;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    const cancel = afterPaint(onScroll);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancel();
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  // Close the mobile menu on navigation.
  useEffect(() => setMobileOpen(false), [location.pathname]);

  // Lock page scroll while the mobile menu is open.
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  const handleLogout = async () => {
    setMobileOpen(false);
    await signOut();
    navigate('/login', { replace: true });
  };

  // Auth pages (the only ones a guest can open) sit on the video: a transparent bar
  // with the logo, the language and the way in. During password recovery there is a
  // session already, so the sign-in buttons are left out.
  if (!session || AUTH_PATHS.includes(location.pathname)) {
    return (
      <header className="absolute inset-x-0 top-0 z-40">
        <nav className="container-lux flex h-20 items-center justify-between gap-3 sm:h-24">
          <Logo tone="light" to="/login" size="h-8 sm:h-11" />
          <div className="flex items-center gap-2 sm:gap-3">
            <LanguageSwitcher tone="dark" />
            {!session && (
              <>
                <Link
                  to={withNext('/login', location)}
                  className="btn btn-ghost btn-ghost-line hidden px-5 py-2.5 sm:inline-flex"
                  aria-current={location.pathname === '/login' ? 'page' : undefined}
                >
                  {t('nav.login')}
                </Link>
                <Link
                  to={withNext('/register', location)}
                  className="btn btn-primary hidden px-5 py-2.5 sm:inline-flex"
                  aria-current={location.pathname === '/register' ? 'page' : undefined}
                >
                  {t('nav.register')}
                </Link>
              </>
            )}
            {/* Phones: no room for the buttons next to the logo — the page itself is the form, linked to the other. */}
          </div>
        </nav>
      </header>
    );
  }

  return (
    <header
      className={`sticky top-0 z-50 transition-colors duration-300 ${
        scrolled || mobileOpen
          ? 'border-b border-beige/80 bg-ivory/85 backdrop-blur-xl'
          : 'border-b border-transparent bg-ivory'
      }`}
    >
      <nav className="container-lux flex h-18 items-center justify-between gap-6 lg:h-20">
        <Logo className="shrink-0" />

        {/* Desktop links (one line; below xl the burger takes over) */}
        <ul className="hidden items-center gap-6 xl:flex 2xl:gap-8">
          {NAV_LINKS.map((link) => (
            <li key={link.to}>
              <NavLink
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  `link-underline text-sm tracking-wide whitespace-nowrap transition-colors ${
                    isActive ? 'active text-ink' : 'text-ink-soft hover:text-ink'
                  }`
                }
              >
                {t(link.key)}
              </NavLink>
            </li>
          ))}
        </ul>

        {/* Desktop actions */}
        <div className="hidden shrink-0 items-center gap-3 xl:flex">
          <LanguageSwitcher />
          <ThemeToggle />
          <Link
            to="/compare"
            aria-label={t('compare.navLabel', { count: compareCount })}
            title={t('compare.title')}
            className="relative flex h-10 w-10 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-beige hover:text-ink"
          >
            <CompareIcon className="h-[1.15rem] w-[1.15rem]" />
            {compareCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-[1.1rem] min-w-[1.1rem] items-center justify-center rounded-full bg-gold px-1 text-[0.65rem] font-medium text-white">
                {compareCount}
              </span>
            )}
          </Link>
          {isSeller && (
            <Link to={ADD_PROPERTY_PATH} className="btn btn-gold px-5 py-2.5 whitespace-nowrap">
              <PlusIcon className="h-4 w-4" />
              {t('nav.addProperty')}
            </Link>
          )}
          <UserMenu />
        </div>

        {/* Mobile burger */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-menu"
          aria-label={mobileOpen ? t('nav.closeMenu') : t('nav.openMenu')}
          className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full transition-colors hover:bg-beige xl:hidden"
        >
          {mobileOpen ? <CloseIcon className="h-6 w-6" /> : <MenuIcon className="h-6 w-6" />}
        </button>
      </nav>

      {/* Mobile menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            id="mobile-menu"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'calc(100dvh - 4.5rem)' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.45, ease: EASE_LUX }}
            className="overflow-y-auto border-t border-beige bg-ivory xl:hidden"
          >
            <div className="container-lux flex min-h-full flex-col py-8">
              <div className="mb-8 flex items-center gap-4 border-b border-beige pb-6">
                <Avatar profile={profile} user={user} size="h-12 w-12" />
                <div className="min-w-0">
                  <p className="truncate font-medium">{profile?.full_name || user?.email}</p>
                  {profile?.role && <p className="text-xs text-gold-dark">{t(`roles.${profile.role}`)}</p>}
                </div>
              </div>

              <ul className="space-y-1">
                {NAV_LINKS.map((link, i) => (
                  <motion.li
                    key={link.to}
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.08 + i * 0.05, duration: 0.4, ease: EASE_LUX }}
                  >
                    <NavLink
                      to={link.to}
                      end={link.end}
                      className={({ isActive }) =>
                        `block py-3 font-serif text-3xl transition-colors ${
                          isActive ? 'text-ink' : 'text-ink-soft hover:text-ink'
                        }`
                      }
                    >
                      {t(link.key)}
                    </NavLink>
                  </motion.li>
                ))}
                <motion.li
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.28, duration: 0.4, ease: EASE_LUX }}
                >
                  <NavLink
                    to="/compare"
                    className={({ isActive }) =>
                      `flex items-center gap-3 py-3 font-serif text-3xl transition-colors ${
                        isActive ? 'text-ink' : 'text-ink-soft hover:text-ink'
                      }`
                    }
                  >
                    {t('compare.title')}
                    {compareCount > 0 && (
                      <span className="rounded-full bg-gold px-2.5 py-0.5 font-sans text-sm text-white">
                        {compareCount}
                      </span>
                    )}
                  </NavLink>
                </motion.li>
                <motion.li
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.3, duration: 0.4, ease: EASE_LUX }}
                >
                  <Link
                    to={roleHome(profile?.role)}
                    className="block py-3 font-serif text-3xl text-ink-soft transition-colors hover:text-ink"
                  >
                    {t(profile?.role === 'buyer' ? 'nav.dashboard' : 'nav.panel')}
                  </Link>
                </motion.li>
              </ul>

              <div className="mt-auto space-y-4 pt-10">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted">{t('nav.language')}</span>
                  <LanguageSwitcher />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted">{t('nav.theme')}</span>
                  <ThemeToggle />
                </div>
                {isSeller && (
                  <Link to={ADD_PROPERTY_PATH} className="btn btn-gold w-full">
                    <PlusIcon className="h-4 w-4" />
                    {t('nav.addProperty')}
                  </Link>
                )}
                <button type="button" onClick={handleLogout} className="btn btn-outline w-full">
                  {t('nav.logout')}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
