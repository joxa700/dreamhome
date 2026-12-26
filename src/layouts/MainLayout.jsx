import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import CompareBar from '../components/property/CompareBar';
import { useAuth } from '../context/AuthContext';
import AuthShell, { AUTH_PATHS } from './AuthShell';
import { afterPaint } from '../lib/afterPaint';

let opened = false; // the first page of this visit has been drawn

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    const toTop = () => window.scrollTo({ top: 0, behavior: 'instant' });
    if (opened) {
      toTop();
      return undefined;
    }
    // The page was just opened, so it is at the top already; this only matters after a reload.
    return afterPaint(() => {
      opened = true;
      toTop();
    });
  }, [pathname]);
  return null;
}

export default function MainLayout() {
  // Guests only reach the auth pages: no compare bar for them.
  const { session } = useAuth();
  const { pathname } = useLocation();
  // Guests (and the password-recovery session) see the auth pages in the dark video shell.
  if (AUTH_PATHS.includes(pathname)) return <AuthShell />;
  return (
    <div className="flex min-h-dvh flex-col">
      <ScrollToTop />
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      {session && <CompareBar />}
    </div>
  );
}
