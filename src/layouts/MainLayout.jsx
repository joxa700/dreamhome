import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import CompareBar from '../components/property/CompareBar';
import { useAuth } from '../context/AuthContext';
import AuthShell, { AUTH_PATHS } from './AuthShell';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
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
