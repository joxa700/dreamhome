import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Page from '../components/Page';

export default function NotFound() {
  const { t } = useTranslation();
  return (
    <Page className="container-lux flex min-h-[65vh] flex-col items-center justify-center py-24 text-center">
      <p className="font-serif text-7xl text-beige-dark sm:text-9xl">{t('pages.notFound.eyebrow')}</p>
      <h1 className="mt-6 text-3xl sm:text-4xl">{t('pages.notFound.title')}</h1>
      <p className="mt-4 max-w-md text-ink-soft">{t('pages.notFound.subtitle')}</p>
      <Link to="/" className="btn btn-primary mt-10">
        {t('common.backHome')}
      </Link>
    </Page>
  );
}
