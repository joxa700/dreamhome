import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import Page from '../../components/Page';

const STATS = {
  buyer: ['favorites', 'inquiries', 'viewed'],
  seller: ['active', 'pending', 'leads'],
  admin: ['pending', 'users', 'leads'],
};

function ComingSoonCard() {
  const { t } = useTranslation();
  return (
    <div className="card-lux flex min-h-64 flex-col items-center justify-center border-dashed p-10 text-center">
      <span className="eyebrow">{t('common.comingSoon')}</span>
      <h3 className="mt-3 text-2xl">{t('placeholder.title')}</h3>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-soft">{t('placeholder.text')}</p>
    </div>
  );
}

export function DashboardOverview({ role }) {
  const { t } = useTranslation();
  const { profile, user } = useAuth();
  const name = profile?.full_name || user?.email;

  return (
    <Page className="space-y-8">
      <header>
        <p className="eyebrow">{t(`roles.${role}`)}</p>
        <h1 className="mt-3 text-3xl sm:text-4xl">{t('dashboard.welcome', { name })}</h1>
        <p className="mt-3 text-ink-soft">{t(`dashboard.${role}.subtitle`)}</p>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        {STATS[role].map((key) => (
          <div key={key} className="card-lux p-6 transition-shadow duration-500 hover:shadow-lg hover:shadow-ink/5">
            <p className="text-sm text-ink-soft">{t(`dashboard.${role}.stats.${key}`)}</p>
            <p className="mt-4 font-serif text-4xl text-ink">—</p>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted">{t('dashboard.statsNote')}</p>

      <ComingSoonCard />
    </Page>
  );
}

export function DashboardSection({ role, section }) {
  const { t } = useTranslation();
  return (
    <Page className="space-y-8">
      <header>
        <p className="eyebrow">{t(`roles.${role}`)}</p>
        <h1 className="mt-3 text-3xl sm:text-4xl">{t(`dashboard.${role}.nav.${section}`)}</h1>
      </header>
      <ComingSoonCard />
    </Page>
  );
}
