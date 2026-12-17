import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Page from '../components/Page';
import { ArrowRightIcon } from '../components/ui/Icons';

/** Generic placeholder; `page` is a key under "pages" in the locale files. */
export default function PlaceholderPage({ page, showSoon = true }) {
  const { t } = useTranslation();
  const params = useParams();

  return (
    <Page>
      <section className="border-b border-beige bg-gradient-to-b from-white to-ivory">
        <div className="container-lux py-20 text-center sm:py-28">
          <p className="eyebrow">{t(`pages.${page}.eyebrow`)}</p>
          <h1 className="mx-auto mt-5 max-w-3xl text-4xl leading-tight sm:text-5xl lg:text-6xl">
            {t(`pages.${page}.title`)}
          </h1>
          <p className="mx-auto mt-6 max-w-xl leading-relaxed text-ink-soft">
            {t(`pages.${page}.subtitle`, params)}
          </p>
        </div>
      </section>

      <div className="container-lux py-16 sm:py-24">
        <div className="card-lux mx-auto flex max-w-2xl flex-col items-center p-10 text-center sm:p-14">
          {showSoon && <span className="eyebrow">{t('common.comingSoon')}</span>}
          <h2 className="mt-3 text-2xl sm:text-3xl">{t('placeholder.title')}</h2>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-soft">{t('placeholder.text')}</p>
          <Link to="/" className="btn btn-outline mt-8">
            {t('common.backHome')}
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </Page>
  );
}
