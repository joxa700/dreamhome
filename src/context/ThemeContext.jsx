import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { AUTH_PATHS } from '../lib/authRedirect';
import { runThemeSwitch } from '../lib/inkWipe';

export const THEME_KEY = 'dh_theme';
const META_COLORS = { light: '#faf8f3', dark: '#12100e' };

const ThemeContext = createContext({ theme: 'light', toggle: () => {} });
export const useTheme = () => useContext(ThemeContext);

const systemDark = () => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;

function readStored() {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === 'light' || v === 'dark' ? v : null;
  } catch {
    return null;
  }
}

/** Puts the class on <html>. The auth pages are always dark by design, so they never get it. */
function paint(theme, onAuth) {
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark' && !onAuth);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', META_COLORS[onAuth ? 'light' : theme]);
}

export function ThemeProvider({ children }) {
  const { pathname } = useLocation();
  const onAuth = AUTH_PATHS.includes(pathname);
  const [stored, setStored] = useState(readStored); // null = follow the system
  const [system, setSystem] = useState(() => (systemDark() ? 'dark' : 'light'));
  const theme = stored ?? system;

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return undefined;
    const onChange = () => setSystem(mq.matches ? 'dark' : 'light');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useLayoutEffect(() => paint(theme, onAuth), [theme, onAuth]);

  /** origin: the click event (or {x, y}) the ink spreads from. */
  const setTheme = useCallback(
    (next, origin) => {
      if (next === theme) return;
      let point = null;
      if (origin?.currentTarget?.getBoundingClientRect) {
        const r = origin.currentTarget.getBoundingClientRect();
        point = origin.clientX || origin.clientY ? { x: origin.clientX, y: origin.clientY } : { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      } else if (origin) {
        point = origin;
      }
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch {
        /* private mode: the choice just lasts for this visit */
      }
      runThemeSwitch(() => {
        paint(next, onAuth);
        flushSync(() => setStored(next));
      }, point);
    },
    [theme, onAuth]
  );

  const toggle = useCallback((origin) => setTheme(theme === 'dark' ? 'light' : 'dark', origin), [theme, setTheme]);
  const value = useMemo(() => ({ theme, setTheme, toggle }), [theme, setTheme, toggle]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
