import { lazy, Suspense } from 'react';
import { matchPath, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import MainLayout from './layouts/MainLayout';
import DashboardLayout from './layouts/DashboardLayout';
import ProtectedRoute, { GuestRoute } from './components/ProtectedRoute';

import Home from './pages/Home';
import { TourLoader } from './components/tour/TourLoader';
import NotFound from './pages/NotFound';
import Spinner from './components/ui/Spinner';
import BrandLoader from './components/ui/BrandLoader';
import AssistantWidget from './components/assistant/AssistantWidget';
import { useAuth } from './context/AuthContext';
import { useReloadOnNewBuild } from './lib/freshness';
import { lazyPage, onFirstInteraction } from './lib/lazyPage';
import { loadAllLanguages } from './i18n';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';
import VerifyEmail from './pages/auth/VerifyEmail';

// Not needed on the home page, so not in the main bundle. The page in the address bar is asked for at once,
// the others (and the other languages) as soon as the visitor does anything: moving between pages never waits.
const Properties = lazyPage(() => import('./pages/Properties'));
const PropertyDetail = lazyPage(() => import('./pages/PropertyDetail'));
const Compare = lazyPage(() => import('./pages/Compare'));
const Contact = lazyPage(() => import('./pages/Contact'));
const MAIN_PAGES = { '/properties': Properties, '/properties/:id': PropertyDetail, '/compare': Compare, '/contact': Contact };
for (const [path, Screen] of Object.entries(MAIN_PAGES)) if (matchPath(path, window.location.pathname)) Screen.preload();
onFirstInteraction(() => {
  Object.values(MAIN_PAGES).forEach((Screen) => Screen.preload());
  loadAllLanguages().catch(() => {}); // loaded on the switch itself then
});

// Dashboards load on demand: charts and image compression stay out of the public bundle.
const named = (loader, name) => lazy(() => loader().then((m) => ({ default: m[name] })));
const DashboardSection = named(() => import('./pages/dashboard/DashboardPages'), 'DashboardSection');
const ProfilePage = lazy(() => import('./pages/dashboard/ProfilePage'));
const BuyerOverview = named(() => import('./pages/dashboard/buyer/BuyerPages'), 'BuyerOverview');
const BuyerFavorites = named(() => import('./pages/dashboard/buyer/BuyerPages'), 'BuyerFavorites');
const BuyerRecent = named(() => import('./pages/dashboard/buyer/BuyerPages'), 'BuyerRecent');
const SellerOverview = named(() => import('./pages/dashboard/seller/SellerPages'), 'SellerOverview');
const SellerProperties = named(() => import('./pages/dashboard/seller/SellerPages'), 'SellerProperties');
const PropertyForm = lazy(() => import('./pages/dashboard/seller/PropertyForm'));
const AdminOverview = lazy(() => import('./pages/dashboard/admin/AdminOverview'));
const AdminProperties = lazy(() => import('./pages/dashboard/admin/AdminProperties'));
// It reads column names in all three languages, so their texts come first (lib/listingImport.js).
const ImportListings = lazy(() => loadAllLanguages().then(() => import('./pages/dashboard/admin/ImportListings')));
const AdminUsers = lazy(() => import('./pages/dashboard/admin/AdminUsers'));
const AdminFurniture = lazy(() => import('./pages/dashboard/admin/AdminFurniture'));
const FurnitureForm = lazy(() => import('./pages/dashboard/admin/FurnitureForm'));
const AdminBundles = lazy(() => import('./pages/dashboard/admin/AdminBundles'));
const AdminOrders = lazy(() => import('./pages/dashboard/admin/AdminOrders'));
const LeadsPage = lazy(() => import('./pages/dashboard/LeadsPage'));
const MyOrders = lazy(() => import('./pages/dashboard/MyOrders'));
const ViewingsPage = lazy(() => import('./pages/dashboard/ViewingsPage'));
// The 3D tour (and three.js with it) never enters the main bundle.
const PropertyTour = lazy(() => import('./pages/PropertyTour'));
// The Interior showroom: its scene chunk (three.js) loads from inside the page.
const FurnitureCatalog = lazy(() => import('./pages/FurnitureCatalog'));
const FurnitureProduct = lazy(() => import('./pages/FurnitureProduct'));
const RoomPlanner = lazy(() => import('./pages/RoomPlanner'));
const Interior = lazy(() => import('./pages/Interior'));
// About carries the calculator, the map and the scroll story: loaded on demand.
const About = lazy(() => import('./pages/About'));

/**
 * Builds /<role> routes for a dashboard.
 * Each section: [path, element] — or [path, i18nKey] for a "coming soon" placeholder.
 */
function dashboardRoutes(role, overview, sections) {
  return (
    <Route
      path={role}
      element={
        <ProtectedRoute roles={[role]}>
          <DashboardLayout role={role} />
        </ProtectedRoute>
      }
    >
      <Route index element={overview} />
      {sections.map(([path, element]) => (
        <Route
          key={path}
          path={path}
          element={typeof element === 'string' ? <DashboardSection role={role} section={element} /> : element}
        />
      ))}
    </Route>
  );
}

/** The catalogue used to live at /interior/catalog: old links keep their filters. */
function OldCatalogLink() {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: '/interior', search, hash }} replace />;
}

export default function App() {
  // Nothing renders until we know who the visitor is: no flash of the site
  // for a guest, and no flash of the login page for a returning user.
  const { loading } = useAuth();
  // An open tab picks up a new deploy on its next navigation.
  useReloadOnNewBuild();
  if (loading) return <BrandLoader />;

  return (
    <>
    <Routes>
      {/* The whole site requires login (migration 009). Guests get only the auth pages. */}
      <Route element={<ProtectedRoute />}>
        {/* Full-screen 3D tour: no navbar / footer. */}
        <Route
          path="properties/:id/tour"
          element={
            <Suspense fallback={<TourLoader />}>
              <PropertyTour />
            </Suspense>
          }
        />

        {/* DREAMHOME Interior: full-screen 3D showroom. */}
        <Route
          path="interior/showroom"
          element={
            <Suspense fallback={<Spinner fullPage />}>
              <Interior />
            </Suspense>
          }
        />
        <Route
          path="interior/planner"
          element={
            <Suspense fallback={<Spinner fullPage />}>
              <RoomPlanner />
            </Suspense>
          }
        />
      </Route>

      <Route element={<MainLayout />}>
        {/* Guests only */}
        <Route element={<GuestRoute />}>
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route path="forgot-password" element={<ForgotPassword />} />
          <Route path="verify-email" element={<VerifyEmail />} />
        </Route>
        <Route path="reset-password" element={<ResetPassword />} />

        {/* Everything else: logged-in users only */}
        <Route element={<ProtectedRoute />}>
          <Route index element={<Home />} />
          <Route
            path="about"
            element={
              <Suspense fallback={<Spinner fullPage />}>
                <About />
              </Suspense>
            }
          />
          {[
            ['properties', Properties],
            ['properties/:id', PropertyDetail],
            ['compare', Compare],
            ['contact', Contact],
            ['interior', FurnitureCatalog],
            ['interior/products/:id', FurnitureProduct],
          ].map(([path, Screen]) => (
            <Route
              key={path}
              path={path}
              element={
                <Suspense fallback={<Spinner fullPage />}>
                  <Screen />
                </Suspense>
              }
            />
          ))}
          <Route path="interior/catalog" element={<OldCatalogLink />} />

          {/* Dashboards (role-protected) */}
          {dashboardRoutes('buyer', <BuyerOverview />, [
            ['favorites', <BuyerFavorites />],
            ['recent', <BuyerRecent />],
            ['viewings', <ViewingsPage role="buyer" />],
            ['orders', <MyOrders role="buyer" />],
            ['profile', <ProfilePage role="buyer" />],
            ['settings', <Navigate to="/buyer/profile" replace />],
          ])}
          {dashboardRoutes('seller', <SellerOverview />, [
            ['properties', <SellerProperties />],
            ['properties/new', <PropertyForm key="new" />],
            ['properties/:id/edit', <PropertyForm key="edit" />],
            ['leads', <LeadsPage role="seller" />],
            ['viewings', <ViewingsPage role="seller" />],
            ['orders', <MyOrders role="seller" />],
            ['profile', <ProfilePage role="seller" />],
            ['settings', <Navigate to="/seller/profile" replace />],
          ])}
          {dashboardRoutes('admin', <AdminOverview />, [
            ['properties', <AdminProperties />],
            ['properties/import', <ImportListings />],
            ['properties/:id/edit', <PropertyForm key="admin-edit" role="admin" />],
            ['moderation', <Navigate to="/admin/properties?tab=pending" replace />],
            ['users', <AdminUsers />],
            ['leads', <LeadsPage role="admin" />],
            ['viewings', <ViewingsPage role="admin" />],
            ['furniture', <AdminFurniture />],
            ['furniture/new', <FurnitureForm key="new" />],
            ['furniture/:id/edit', <FurnitureForm key="edit" />],
            ['bundles', <AdminBundles />],
            ['orders', <AdminOrders />],
            ['profile', <ProfilePage role="admin" />],
          ])}

          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
    {/* Beside the routes: the conversation survives a page change. */}
    <AssistantWidget />
    </>
  );
}
