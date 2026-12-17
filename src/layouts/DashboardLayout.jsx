import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import {
  CubeIcon,
  GridIcon,
  HeartIcon,
  ListIcon,
  MessageIcon,
  PlusIcon,
  SettingsIcon,
  ShieldIcon,
  UsersIcon,
} from '../components/ui/Icons';
import { Avatar } from '../components/layout/UserMenu';

export const DASHBOARD_NAV = {
  buyer: [
    { to: '/buyer', key: 'overview', icon: GridIcon, end: true },
    { to: '/buyer/favorites', key: 'favorites', icon: HeartIcon },
    { to: '/buyer/inquiries', key: 'inquiries', icon: MessageIcon },
    { to: '/buyer/settings', key: 'settings', icon: SettingsIcon },
  ],
  seller: [
    { to: '/seller', key: 'overview', icon: GridIcon, end: true },
    { to: '/seller/properties', key: 'listings', icon: ListIcon, end: true },
    { to: '/seller/properties/new', key: 'add', icon: PlusIcon },
    { to: '/seller/leads', key: 'leads', icon: MessageIcon },
    { to: '/seller/settings', key: 'settings', icon: SettingsIcon },
  ],
  admin: [
    { to: '/admin', key: 'overview', icon: GridIcon, end: true },
    { to: '/admin/moderation', key: 'moderation', icon: ShieldIcon },
    { to: '/admin/properties', key: 'properties', icon: CubeIcon },
    { to: '/admin/users', key: 'users', icon: UsersIcon },
    { to: '/admin/leads', key: 'leads', icon: MessageIcon },
  ],
};

export default function DashboardLayout({ role }) {
  const { t } = useTranslation();
  const { profile, user } = useAuth();
  const { pathname } = useLocation();
  const items = DASHBOARD_NAV[role];

  return (
    <div className="container-lux grid gap-8 py-8 lg:grid-cols-[17rem_1fr] lg:gap-12 lg:py-14">
      {/* Sidebar (laptop) */}
      <aside className="hidden lg:block">
        <div className="card-lux sticky top-28 p-5">
          <div className="flex items-center gap-3 px-2 pb-5">
            <Avatar profile={profile} user={user} size="h-11 w-11" />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{profile?.full_name || user?.email}</p>
              <p className="text-[0.65rem] tracking-[0.2em] text-gold-dark uppercase">{t(`roles.${role}`)}</p>
            </div>
          </div>
          <p className="eyebrow px-2 pb-3 text-muted">{t('dashboard.panel')}</p>
          <nav className="space-y-1">
            {items.map(({ to, key, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all duration-300 ${
                    isActive ? 'bg-ink text-white' : 'text-ink-soft hover:translate-x-0.5 hover:bg-ivory hover:text-ink'
                  }`
                }
              >
                <Icon className="h-[1.1rem] w-[1.1rem]" />
                {t(`dashboard.${role}.nav.${key}`)}
              </NavLink>
            ))}
          </nav>
        </div>
      </aside>

      {/* Tabs (phone / tablet) */}
      <nav className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 sm:-mx-8 sm:px-8 lg:hidden">
        {items.map(({ to, key, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm transition-colors ${
                isActive ? 'border-ink bg-ink text-white' : 'border-beige bg-white text-ink-soft'
              }`
            }
          >
            <Icon className="h-4 w-4" />
            {t(`dashboard.${role}.nav.${key}`)}
          </NavLink>
        ))}
      </nav>

      <section key={pathname} className="min-w-0">
        <Outlet />
      </section>
    </div>
  );
}
