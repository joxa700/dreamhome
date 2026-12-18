import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useAuth, roleHome } from '../../context/AuthContext';
import { ChevronDownIcon, GridIcon, LogoutIcon } from '../ui/Icons';

export function initials(name, email) {
  const source = (name || email || '?').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[1][0] : source.slice(0, 2);
  return letters.toUpperCase();
}

export function Avatar({ profile, user, size = 'h-9 w-9' }) {
  if (profile?.avatar_url) {
    return <img src={profile.avatar_url} alt="" className={`${size} rounded-full object-cover`} />;
  }
  return (
    <span
      className={`${size} inline-flex items-center justify-center rounded-full bg-beige font-serif text-sm text-ink`}
    >
      {initials(profile?.full_name, user?.email)}
    </span>
  );
}

export default function UserMenu() {
  const { t } = useTranslation();
  const { user, profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const handleLogout = async () => {
    setOpen(false);
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t('nav.account')}
        className="flex items-center gap-2 rounded-full border border-transparent py-1 pr-2 pl-1 transition-colors hover:border-beige hover:bg-surface"
      >
        <Avatar profile={profile} user={user} />
        <ChevronDownIcon className={`h-4 w-4 text-muted transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            className="card-lux absolute right-0 mt-3 w-64 origin-top-right overflow-hidden p-2 shadow-xl shadow-ink/5"
          >
            <div className="px-3 py-3">
              <p className="truncate font-medium">{profile?.full_name || user?.email}</p>
              <p className="truncate text-xs text-muted">{user?.email}</p>
              {profile?.role && (
                <span className="mt-2 inline-block rounded-full bg-ivory px-2.5 py-0.5 text-xs text-gold-dark">
                  {t(`roles.${profile.role}`)}
                </span>
              )}
            </div>
            <div className="my-1 h-px bg-beige" />
            <Link
              to={roleHome(profile?.role)}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors hover:bg-ivory"
            >
              <GridIcon className="h-4 w-4 text-muted" />
              {t(profile?.role === 'buyer' ? 'nav.dashboard' : 'nav.panel')}
            </Link>
            <button
              type="button"
              role="menuitem"
              onClick={handleLogout}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors hover:bg-ivory"
            >
              <LogoutIcon className="h-4 w-4 text-muted" />
              {t('nav.logout')}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
