import { Suspense, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import {
  BagIcon,
  CalendarIcon,
  CompareIcon,
  CubeIcon,
  EyeIcon,
  GridIcon,
  LayersIcon,
  HeartIcon,
  ListIcon,
  MessageIcon,
  PlusIcon,
  SettingsIcon,
  SofaIcon,
  UsersIcon,
} from '../components/ui/Icons';
import { Avatar } from '../components/layout/UserMenu';
import Spinner from '../components/ui/Spinner';
import { fetchPendingCount, onPendingChange } from '../lib/listings';
import { fetchNewLeadsCount, onLeadsChange } from '../lib/leads';
import { fetchNewOrdersCount } from '../lib/orders';

export const DASHBOARD_NAV = {
  buyer: [
    { to: '/buyer', key: 'overview', icon: GridIcon, end: true },
    { to: '/buyer/favorites', key: 'favorites', icon: HeartIcon },
    { to: '/buyer/recent', key: 'recent', icon: EyeIcon },
    { to: '/buyer/orders', key: 'orders', icon: BagIcon },
    { to: '/buyer/viewings', key: 'viewings', icon: CalendarIcon },
    { to: '/compare', key: 'compare', icon: CompareIcon },
    { to: '/buyer/profile', key: 'profile', icon: SettingsIcon },
  ],
  seller: [
    { to: '/seller', key: 'overview', icon: GridIcon, end: true },
    { to: '/seller/properties', key: 'listings', icon: ListIcon, end: true },
    { to: '/seller/properties/new', key: 'add', icon: PlusIcon },
    { to: '/seller/leads', key: 'leads', icon: MessageIcon, badge: 'leads' },
    { to: '/seller/viewings', key: 'viewings', icon: CalendarIcon },
    { to: '/seller/orders', key: 'orders', icon: BagIcon },
    { to: '/seller/profile', key: 'profile', icon: SettingsIcon },
  ],
  admin: [
    { to: '/admin', key: 'overview', icon: GridIcon, end: true },
    { to: '/admin/properties', key: 'properties', icon: CubeIcon, badge: 'pending' },
    { to: '/admin/users', key: 'users', icon: UsersIcon },
    { to: '/admin/leads', key: 'leads', icon: MessageIcon, badge: 'leads' },
    { to: '/admin/viewings', key: 'viewings', icon: CalendarIcon },
    { to: '/admin/furniture', key: 'furniture', icon: SofaIcon },
    { to: '/admin/bundles', key: 'bundles', icon: LayersIcon },
    { to: '/admin/orders', key: 'orders', icon: BagIcon, badge: 'orders' },
    { to: '/admin/profile', key: 'profile', icon: SettingsIcon },
  ],
};

/** A live count for a sidebar badge; refreshes on `subscribe` events and every minute. */
function useLiveCount(enabled, fetchCount, subscribe) {
  const [count, setCount] = useState(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const load = () =>
      fetchCount()
        .then((n) => alive && setCount(n))
        .catch(() => {});
    load();
    const off = subscribe(load);
    const timer = setInterval(load, 60_000);
    return () => {
      alive = false;
      off();
      clearInterval(timer);
    };
  }, [enabled, fetchCount, subscribe]);
  return count;
}

function Badge({ value, label }) {
  if (!value) return null;
  return (
    <span
      aria-label={label}
      className="ml-auto min-w-6 rounded-full bg-gold px-1.5 py-0.5 text-center text-[0.7rem] font-medium text-white tabular-nums"
    >
      {value > 99 ? '99+' : value}
    </span>
  );
}

export default function DashboardLayout({ role }) {
  const { t } = useTranslation();
  const { profile, user } = useAuth();
  const { pathname } = useLocation();
  const items = DASHBOARD_NAV[role];
  // Listings waiting for moderation (admin) and new leads (seller, admin).
  const pending = useLiveCount(role === 'admin', fetchPendingCount, onPendingChange);
  const leads = useLiveCount(role !== 'buyer', fetchNewLeadsCount, onLeadsChange);
  const orders = useLiveCount(role === 'admin', fetchNewOrdersCount, onLeadsChange);
  const badges = { pending, leads, orders };
  const BADGE_LABELS = { leads: 'dashboard.newLeadsBadge', orders: 'dashboard.newOrdersBadge', pending: 'dashboard.pendingBadge' };
  const badgeLabel = (badge) => t(BADGE_LABELS[badge], { count: badges[badge] ?? 0 });

  return (
    <div className="container-lux grid gap-8 py-8 lg:grid-cols-[17rem_1fr] lg:gap-12 lg:py-14">
      {/* Sidebar (laptop) */}
      <aside className="hidden lg:block">
        <div className="card-lux sticky top-28 p-5">
          <div className="flex items-center gap-3 px-2 pb-5">
            <Avatar profile={profile} user={user} size="h-11 w-11" />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{profile?.full_name || user?.email}</p>
              <p className="text-xs text-gold-dark">{t(`roles.${role}`)}</p>
            </div>
          </div>
          <p className="eyebrow px-2 pb-3 text-muted">{t('dashboard.panel')}</p>
          <nav className="space-y-1">
            {items.map(({ to, key, icon: Icon, end, badge }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors duration-200 ${
                    isActive ? 'bg-ink text-on-ink' : 'text-ink-soft hover:bg-ivory hover:text-ink'
                  }`
                }
              >
                {() => (
                  <>
                    <Icon className="h-[1.1rem] w-[1.1rem]" />
                    {t(`dashboard.${role}.nav.${key}`)}
                    {badge && <Badge value={badges[badge]} label={badgeLabel(badge)} />}
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </div>
      </aside>

      {/* Tabs (phone / tablet) */}
      <nav className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 sm:-mx-8 sm:px-8 lg:hidden">
        {items.map(({ to, key, icon: Icon, end, badge }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm transition-colors ${
                isActive ? 'border-ink bg-ink text-on-ink' : 'border-beige bg-surface text-ink-soft'
              }`
            }
          >
            {() => (
              <>
                <Icon className="h-4 w-4" />
                {t(`dashboard.${role}.nav.${key}`)}
                {badge && <Badge value={badges[badge]} label={badgeLabel(badge)} />}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <section key={pathname} className="min-w-0">
        <Suspense fallback={<Spinner fullPage />}>
          <Outlet />
        </Suspense>
      </section>
    </div>
  );
}
