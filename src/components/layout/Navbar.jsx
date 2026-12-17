import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useAuth, roleHome } from '../../context/AuthContext';
import Logo from './Logo';
import LanguageSwitcher from './LanguageSwitcher';
import UserMenu, { Avatar } from './UserMenu';
import { CloseIcon, CompareIcon, MenuIcon, PlusIcon } from '../ui/Icons';
import { compareList } from '../../lib/localList';
import { EASE_LUX } from '../Page';

export const NAV_LINKS = [
  { to: '/', key: 'nav.home', end: true },
  { to: '/properties', key: 'nav.properties' },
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
  // Come back here after logging in (but never "back" to an auth page).
  const onAuthPage = ['/login', '/register', '/forgot-password'].includes(location.pathname);
  const loginState = onAuthPage ? location.state : { from: location.pathname + location.search };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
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
    navigate('/');
  };

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-500 ${
        scrolled || mobileOpen
          ? 'border-b border-beige/80 bg-ivory/85 backdrop-blur-xl'
          : 'border-b border-transparent bg-ivory'
      }`}
    >
      <nav className="container-lux flex h-18 items-center justify-between gap-6 lg:h-20">
        <Logo />

        {/* Desktop links */}
        <ul className="hidden items-center gap-9 lg:flex">
          {NAV_LINKS.map((link) => (
            <li key={link.to}>
              <NavLink
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  `link-underline text-sm tracking-wide transition-colors ${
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
        <div className="hidden items-center gap-3 lg:flex">
          <LanguageSwitcher />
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
            <Link to={ADD_PROPERTY_PATH} className="btn btn-gold px-5 py-2.5">
              <PlusIcon className="h-4 w-4" />
              {t('nav.addProperty')}
            </Link>
          )}
          {session ? (
            <UserMenu />
          ) : (
            <>
              <Link to="/login" state={loginState} className="btn btn-ghost px-5 py-2.5">
                {t('nav.login')}
              </Link>
              <Link to="/register" className="btn btn-primary px-5 py-2.5">
                {t('nav.register')}
              </Link>
            </>
          )}
        </div>

        {/* Mobile burger */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-menu"
          aria-label={mobileOpen ? t('nav.closeMenu') : t('nav.openMenu')}
          className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full transition-colors hover:bg-beige lg:hidden"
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
            className="overflow-y-auto border-t border-beige bg-ivory lg:hidden"
          >
            <div className="container-lux flex min-h-full flex-col py-8">
              {session && (
                <div className="mb-8 flex items-center gap-4 border-b border-beige pb-6">
                  <Avatar profile={profile} user={user} size="h-12 w-12" />
                  <div className="min-w-0">
                    <p className="truncate font-medium">{profile?.full_name || user?.email}</p>
                    {profile?.role && (
                      <p className="text-xs tracking-[0.2em] text-gold-dark uppercase">
                        {t(`roles.${profile.role}`)}
                      </p>
                    )}
                  </div>
                </div>
              )}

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
                      <span className="rounded-full bg-gold px-2.5 py-0.5 font-sans text-sm text-white">{compareCount}</span>
                    )}
                  </NavLink>
                </motion.li>
                {session && (
                  <motion.li
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.3, duration: 0.4, ease: EASE_LUX }}
                  >
                    <Link
                      to={roleHome(profile?.role)}
                      className="block py-3 font-serif text-3xl text-ink-soft transition-colors hover:text-ink"
                    >
                      {t('nav.dashboard')}
                    </Link>
                  </motion.li>
                )}
              </ul>

              <div className="mt-auto space-y-4 pt-10">
                <div className="flex items-center justify-between">
                  <span className="text-xs tracking-[0.2em] text-muted uppercase">{t('nav.language')}</span>
                  <LanguageSwitcher />
                </div>
                {isSeller && (
                  <Link to={ADD_PROPERTY_PATH} className="btn btn-gold w-full">
                    <PlusIcon className="h-4 w-4" />
                    {t('nav.addProperty')}
                  </Link>
                )}
                {session ? (
                  <button type="button" onClick={handleLogout} className="btn btn-outline w-full">
                    {t('nav.logout')}
                  </button>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <Link to="/login" state={loginState} className="btn btn-outline">
                      {t('nav.login')}
                    </Link>
                    <Link to="/register" className="btn btn-primary">
                      {t('nav.register')}
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
