import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth, roleHome } from '../context/AuthContext';
import BrandLoader from './ui/BrandLoader';
import { loginUrl, nextFrom } from '../lib/authRedirect';
import Page from './Page';

/**
 * Usage:
 *   <ProtectedRoute roles={['seller']}><SellerLayout /></ProtectedRoute>
 *   <Route element={<ProtectedRoute roles={['admin']} />}>...</Route>
 * Without `roles` any logged-in user is allowed. The whole site sits behind
 * this: a guest goes to /login?next=<this page>.
 */
export default function ProtectedRoute({ roles, children }) {
  const { session, profile, loading, signOut, signedOut } = useAuth();
  const location = useLocation();
  const { t } = useTranslation();

  if (loading) return <BrandLoader />;

  if (!session) return <Navigate to={signedOut ? '/login' : loginUrl(location)} replace />;

  if (!profile) {
    return (
      <Page className="container-lux flex min-h-[60vh] flex-col items-center justify-center py-24 text-center">
        <h1 className="text-3xl">{t('errors.profileMissingTitle')}</h1>
        <p className="mt-4 max-w-md text-ink-soft">{t('errors.profileMissingText')}</p>
        <button type="button" onClick={signOut} className="btn btn-outline mt-8">
          {t('nav.logout')}
        </button>
      </Page>
    );
  }

  if (roles && !roles.includes(profile.role)) {
    return <Navigate to={roleHome(profile.role)} replace />;
  }

  return children ?? <Outlet />;
}

/**
 * Only for visitors who are NOT logged in (login, register, forgot password): after login → ?next=, else the home page "/"
 * (for every role; dashboards are reached from the avatar menu). A logged-in user opening /login lands here too.
 */
export function GuestRoute() {
  const { session, profile, loading, recovering } = useAuth();
  const location = useLocation();

  if (loading) return <BrandLoader />;
  // A password-reset code was just accepted: set the new password first.
  if (session && recovering) return <Navigate to="/reset-password" replace />;
  if (session && profile) {
    return <Navigate to={nextFrom(location) || '/'} replace />;
  }
  return <Outlet />;
}
