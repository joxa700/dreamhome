import { Route, Routes } from 'react-router-dom';
import MainLayout from './layouts/MainLayout';
import DashboardLayout from './layouts/DashboardLayout';
import ProtectedRoute, { GuestRoute } from './components/ProtectedRoute';

import Home from './pages/Home';
import Properties from './pages/Properties';
import PropertyDetail from './pages/PropertyDetail';
import PlaceholderPage from './pages/PlaceholderPage';
import NotFound from './pages/NotFound';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';
import { DashboardOverview, DashboardSection } from './pages/dashboard/DashboardPages';
import AdminUsers from './pages/dashboard/admin/AdminUsers';

/**
 * Builds /<role>, /<role>/<section> routes for a dashboard.
 * Each section: [path, i18nKey, element?] — without an element it is a placeholder.
 */
function dashboardRoutes(role, sections) {
  return (
    <Route
      path={role}
      element={
        <ProtectedRoute roles={[role]}>
          <DashboardLayout role={role} />
        </ProtectedRoute>
      }
    >
      <Route index element={<DashboardOverview role={role} />} />
      {sections.map(([path, section, element]) => (
        <Route key={path} path={path} element={element ?? <DashboardSection role={role} section={section} />} />
      ))}
    </Route>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        {/* Public */}
        <Route index element={<Home />} />
        <Route path="properties" element={<Properties />} />
        <Route path="properties/:id" element={<PropertyDetail />} />
        <Route path="about" element={<PlaceholderPage page="about" />} />
        <Route path="contact" element={<PlaceholderPage page="contact" />} />

        {/* Guests only */}
        <Route element={<GuestRoute />}>
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route path="forgot-password" element={<ForgotPassword />} />
        </Route>
        <Route path="reset-password" element={<ResetPassword />} />

        {/* Dashboards (role-protected) */}
        {dashboardRoutes('buyer', [
          ['favorites', 'favorites'],
          ['inquiries', 'inquiries'],
          ['settings', 'settings'],
        ])}
        {dashboardRoutes('seller', [
          ['properties', 'listings'],
          ['properties/new', 'add'],
          ['leads', 'leads'],
          ['settings', 'settings'],
        ])}
        {dashboardRoutes('admin', [
          ['moderation', 'moderation'],
          ['properties', 'properties'],
          ['users', 'users', <AdminUsers />],
          ['leads', 'leads'],
        ])}

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
