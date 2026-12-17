import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth, roleHome } from '../context/AuthContext';
import Spinner from './ui/Spinner';
import Page from './Page';

/**
 * Usage:
 *   <ProtectedRoute roles={['seller']}><SellerLayout /></ProtectedRoute>
 *   <Route element={<ProtectedRoute roles={['admin']} />}>...</Route>
 * Without `roles` any logged-in user is allowed.
 */
export default function ProtectedRoute({ roles, children }) {
  const { session, profile, loading, signOut } = useAuth();
  const location = useLocation();
  const { t } = useTranslation();

  if (loading) return <Spinner fullPage />;

  if (!session) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }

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

/** Only for visitors who are NOT logged in (login, register, forgot password). */
export function GuestRoute() {
  const { session, profile, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Spinner fullPage />;
  if (session && profile) {
    return <Navigate to={location.state?.from || roleHome(profile.role)} replace />;
  }
  return <Outlet />;
}
