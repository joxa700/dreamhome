import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import Page from '../../../components/Page';
import { LoadError, PageHeader, StatCard } from '../../../components/dashboard/DashboardUI';
import { ArrowRightIcon, CheckIcon, CubeIcon, ShieldIcon, UsersIcon } from '../../../components/ui/Icons';
import ExchangeRateCard from '../../../components/dashboard/ExchangeRateCard';
import { fetchAdminStats } from '../../../lib/listings';

/*
 * Chart colours: one series for the city bars, three categories for the
 * type donut. Checked with the dataviz palette validator on white (mid-tone, so they hold on the dark surface too):
 * lightness band, chroma, CVD separation (worst ΔE 14.7) and 3:1 contrast all pass.
 */
const BAR_COLOR = '#a87d2c';
const TYPE_COLORS = { apartment: '#a87d2c', house: '#2a6a9a', villa: '#b4573c' };
const INK = 'var(--color-ink)';
const MUTED = 'var(--color-muted)';
const GRID = 'var(--color-beige)';

function ChartTooltip({ active, payload, label, render }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-beige bg-surface px-3.5 py-2.5 text-sm shadow-lg shadow-ink/5">
      {render(payload[0], label)}
    </div>
  );
}

function ChartCard({ title, children, table }) {
  const { t } = useTranslation();
  return (
    <section className="card-lux flex flex-col p-6">
      <h2 className="text-xl sm:text-2xl">{title}</h2>
      <div className="mt-6 flex-1">{children}</div>
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer text-ink-soft hover:text-ink">{t('admin.overview.showTable')}</summary>
        <table className="mt-3 w-full text-left">
          <tbody>
            {table.map(([name, value]) => (
              <tr key={name} className="border-b border-beige/70 last:border-0">
                <th scope="row" className="py-2 font-normal text-ink-soft">
                  {name}
                </th>
                <td className="py-2 text-right tabular-nums">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

function CityChart({ data }) {
  const { t } = useTranslation();
  const top = data.slice(0, 8);
  const height = Math.max(180, top.length * 44);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={top} layout="vertical" margin={{ top: 0, right: 36, bottom: 0, left: 0 }} barCategoryGap={10}>
        <CartesianGrid horizontal={false} stroke={GRID} />
        <XAxis type="number" allowDecimals={false} tick={{ fill: MUTED, fontSize: 12 }} axisLine={false} tickLine={false} />
        <YAxis
          type="category"
          dataKey="city"
          width={96}
          tick={{ fill: INK, fontSize: 13 }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          cursor={{ fill: 'var(--color-beige)', fillOpacity: 0.45 }}
          content={
            <ChartTooltip
              render={(p, label) => (
                <>
                  <p className="font-medium">{label}</p>
                  <p className="text-ink-soft">{t('common.listings', { count: p.value })}</p>
                </>
              )}
            />
          }
        />
        <Bar dataKey="count" fill={BAR_COLOR} radius={[0, 4, 4, 0]} maxBarSize={22} isAnimationActive>
          <LabelList dataKey="count" position="right" fill={INK} fontSize={12} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

function TypeChart({ data }) {
  const { t } = useTranslation();
  const total = data.reduce((s, d) => s + d.count, 0);
  const rows = data.map((d) => ({ ...d, name: t(`property.typesPlural.${d.type}`) }));
  return (
    <div className="grid items-center gap-6 sm:grid-cols-[1fr_auto]">
      <div className="relative">
        <ResponsiveContainer width="100%" height={220}>
          <PieChart>
            <Pie
              data={rows}
              dataKey="count"
              nameKey="name"
              innerRadius="62%"
              outerRadius="92%"
              paddingAngle={0}
              stroke="var(--color-surface)"
              strokeWidth={2}
              startAngle={90}
              endAngle={-270}
            >
              {rows.map((d) => (
                <Cell key={d.type} fill={TYPE_COLORS[d.type] ?? MUTED} />
              ))}
            </Pie>
            <Tooltip
              content={
                <ChartTooltip
                  render={(p) => (
                    <>
                      <p className="font-medium">{p.name}</p>
                      <p className="text-ink-soft">
                        {t('common.listings', { count: p.value })} · {Math.round((p.value / total) * 100)}%
                      </p>
                    </>
                  )}
                />
              }
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-serif text-3xl leading-none">{total}</span>
          <span className="mt-1 text-xs text-muted">{t('admin.overview.totalShort')}</span>
        </div>
      </div>
      <ul className="space-y-3 text-sm">
        {rows.map((d) => (
          <li key={d.type} className="flex items-center gap-3">
            <span className="h-3 w-3 shrink-0 rounded-sm" style={{ backgroundColor: TYPE_COLORS[d.type] ?? MUTED }} />
            <span className="text-ink-soft">{d.name}</span>
            <span className="ml-auto pl-4 font-medium tabular-nums">{d.count}</span>
            <span className="w-10 text-right text-xs text-muted tabular-nums">{Math.round((d.count / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function AdminOverview() {
  const { t } = useTranslation();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(false);

  const load = useCallback(() => {
    setError(false);
    fetchAdminStats()
      .then(setStats)
      .catch(() => setError(true));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const loading = !stats && !error;

  return (
    <Page className="space-y-10">
      <PageHeader
        eyebrow={t('roles.admin')}
        title={t('dashboard.admin.nav.overview')}
        subtitle={t('dashboard.admin.subtitle')}
        action={
          stats?.pending > 0 && (
            <Link to="/admin/properties?tab=pending" className="btn btn-gold">
              {t('admin.overview.review', { count: stats.pending })}
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
          )
        }
      />

      {error ? (
        <LoadError onRetry={load} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <StatCard label={t('admin.overview.stats.users')} value={stats?.users} loading={loading} icon={UsersIcon} to="/admin/users" />
            <StatCard
              label={t('admin.overview.stats.properties')}
              value={stats?.properties}
              loading={loading}
              icon={CubeIcon}
              to="/admin/properties?tab=all"
            />
            <StatCard
              label={t('admin.overview.stats.pending')}
              value={stats?.pending}
              loading={loading}
              icon={ShieldIcon}
              accent={stats?.pending > 0}
              to="/admin/properties?tab=pending"
            />
            <StatCard
              label={t('admin.overview.stats.active')}
              value={stats?.active}
              loading={loading}
              icon={CheckIcon}
              to="/admin/properties?tab=approved"
            />
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
            {loading ? (
              <>
                <div className="card-lux h-80 animate-pulse" />
                <div className="card-lux h-80 animate-pulse" />
              </>
            ) : stats.properties === 0 ? (
              <p className="card-lux p-10 text-center text-sm text-ink-soft xl:col-span-2">{t('admin.overview.noData')}</p>
            ) : (
              <>
                <ChartCard title={t('admin.overview.byCity')} table={stats.byCity.map((d) => [d.city, d.count])}>
                  <CityChart data={stats.byCity} />
                </ChartCard>
                <ChartCard
                  title={t('admin.overview.byType')}
                  table={stats.byType.map((d) => [t(`property.typesPlural.${d.type}`), d.count])}
                >
                  <TypeChart data={stats.byType} />
                </ChartCard>
              </>
            )}
          </div>
        </>
      )}
      <ExchangeRateCard />
    </Page>
  );
}
