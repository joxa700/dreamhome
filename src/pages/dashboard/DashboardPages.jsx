import { useTranslation } from 'react-i18next';
import Page from '../../components/Page';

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
