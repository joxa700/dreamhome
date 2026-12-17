import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import Page, { EASE_LUX } from '../components/Page';
import LeadForm from '../components/leads/LeadForm';
import ImageWithFallback from '../components/ui/ImageWithFallback';
import { KeyIcon, MessageIcon, PinIcon, ShieldIcon, SunIcon } from '../components/ui/Icons';
import { SITE_IMAGES } from '../lib/images';

const OPTIONS = [
  { type: 'contact', param: null, icon: MessageIcon },
  { type: 'sell_request', param: 'sell', icon: KeyIcon },
];

export default function Contact() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const type = params.get('type') === 'sell' ? 'sell_request' : 'contact';

  useEffect(() => {
    const prev = document.title;
    document.title = `${t('pages.contact.title')} — ${t('app.name')}`;
    return () => {
      document.title = prev;
    };
  }, [t]);

  const choose = (opt) => setParams(opt.param ? { type: opt.param } : {}, { replace: true });

  return (
    <Page>
      <section className="border-b border-beige bg-gradient-to-b from-white to-ivory">
        <div className="container-lux py-16 sm:py-20">
          <p className="eyebrow">{t('pages.contact.eyebrow')}</p>
          <h1 className="mt-5 max-w-3xl text-4xl leading-tight sm:text-5xl lg:text-6xl">{t('pages.contact.title')}</h1>
          <p className="mt-6 max-w-xl leading-relaxed text-ink-soft">{t('pages.contact.subtitle')}</p>
        </div>
      </section>

      <div className="container-lux grid gap-10 py-14 sm:py-20 lg:grid-cols-[1.2fr_1fr] lg:gap-14">
        {/* Form */}
        <div className="card-lux p-5 sm:p-9">
          <div role="radiogroup" aria-label={t('contactPage.chooseLabel')} className="grid gap-3 sm:grid-cols-2">
            {OPTIONS.map((opt) => {
              const active = opt.type === type;
              const Icon = opt.icon;
              return (
                <button
                  key={opt.type}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => choose(opt)}
                  className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-all duration-300 ${
                    active
                      ? 'border-ink bg-ink text-white'
                      : 'border-beige bg-white text-ink hover:-translate-y-0.5 hover:border-beige-dark'
                  }`}
                >
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                      active ? 'bg-white/10 text-gold' : 'bg-ivory text-gold-dark'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{t(`contactPage.options.${opt.type}.title`)}</span>
                    <span className={`mt-1 block text-xs leading-relaxed ${active ? 'text-white/70' : 'text-muted'}`}>
                      {t(`contactPage.options.${opt.type}.text`)}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-8 border-t border-beige pt-8">
            <h2 className="text-2xl sm:text-3xl">{t(`contactPage.formTitle.${type}`)}</h2>
            <div className="mt-6">
              <LeadForm
                key={type}
                type={type}
                messagePlaceholder={t(`contactPage.placeholder.${type}`)}
                submitLabel={t(`contactPage.submit.${type}`)}
              />
            </div>
          </div>
        </div>

        {/* Side */}
        <aside className="space-y-6">
          <div className="group overflow-hidden rounded-[1.25rem]">
            <ImageWithFallback
              src={SITE_IMAGES.apartment}
              alt={t('contactPage.photoAlt')}
              className="aspect-[4/3] lg:aspect-[5/4]"
              imgClassName="transition-transform duration-700 ease-[var(--ease-lux)] group-hover:scale-[1.03]"
            />
          </div>

          <motion.div
            key={type}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE_LUX }}
            className="card-lux p-6 sm:p-7"
          >
            <p className="eyebrow">{t(`contactPage.steps.${type}.eyebrow`)}</p>
            <ol className="mt-5 space-y-5">
              {[1, 2, 3].map((n) => (
                <li key={n} className="flex gap-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-beige-dark font-serif text-sm text-gold-dark">
                    {n}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-ink">{t(`contactPage.steps.${type}.s${n}.title`)}</p>
                    <p className="mt-1 text-sm leading-relaxed text-ink-soft">{t(`contactPage.steps.${type}.s${n}.text`)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </motion.div>

          <ul className="card-lux divide-y divide-beige text-sm">
            <li className="flex items-center gap-3 px-6 py-4">
              <PinIcon className="h-5 w-5 shrink-0 text-gold-dark" />
              <span className="text-ink-soft">{t('footer.address')}</span>
            </li>
            <li className="flex items-center gap-3 px-6 py-4">
              <SunIcon className="h-5 w-5 shrink-0 text-gold-dark" />
              <span className="text-ink-soft">{t('footer.hours')}</span>
            </li>
            <li className="flex items-center gap-3 px-6 py-4">
              <ShieldIcon className="h-5 w-5 shrink-0 text-gold-dark" />
              <span className="text-ink-soft">{t('contactPage.privacy')}</span>
            </li>
          </ul>
        </aside>
      </div>
    </Page>
  );
}
