import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import Navbar from '../components/layout/Navbar';
import AuthBackdrop from '../components/auth/AuthBackdrop';
import AuthIntro from '../components/auth/AuthIntro';

/** Pages that wear the dark cinematic shell (also while a recovery session exists). */
export const AUTH_PATHS = ['/login', '/register', '/verify-email', '/forgot-password', '/reset-password'];

const INTRO_KEY = 'dh_intro_seen';
const ShellContext = createContext({ introDone: true });
export const useAuthShell = () => useContext(ShellContext);

function introSeen() {
  try {
    return sessionStorage.getItem(INTRO_KEY) === '1';
  } catch {
    return true;
  }
}

/**
 * Video ground + transparent navbar + intro. The intro plays once per browser
 * session; moving between login / register / code screens keeps this shell
 * mounted, so nothing restarts.
 */
export default function AuthShell() {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const [introDone, setIntroDone] = useState(() => reduced || introSeen());

  // Mark as seen when it starts (a reload mid-intro does not replay it).
  useEffect(() => {
    if (!introDone) {
      try {
        sessionStorage.setItem(INTRO_KEY, '1');
      } catch {
        /* private mode: fine */
      }
    }
  }, [introDone]);

  // Overscroll / rubber-band never shows the ivory page colour.
  useEffect(() => {
    const prev = document.documentElement.style.backgroundColor;
    document.documentElement.style.backgroundColor = '#0b0a09';
    return () => {
      document.documentElement.style.backgroundColor = prev;
    };
  }, []);

  const finish = useCallback(() => setIntroDone(true), []);

  return (
    <ShellContext.Provider value={{ introDone }}>
      <div className="auth-dark relative isolate flex min-h-dvh flex-col bg-[#0b0a09] text-[#faf8f3]">
        <AuthBackdrop play={introDone} reduced={reduced} />
        <AuthIntro show={!introDone} onDone={finish} />
        <Navbar />
        <main className="flex flex-1 flex-col">
          <Outlet />
        </main>
        <footer className="container-lux flex flex-col items-center justify-between gap-1 py-5 text-xs text-white/45 sm:flex-row">
          <p>
            © {new Date().getFullYear()} {t('app.name')}. {t('footer.rights')}
          </p>
          <p>{t('app.tagline')}</p>
        </footer>
      </div>
    </ShellContext.Provider>
  );
}
