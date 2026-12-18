import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import Page, { EASE_LUX } from '../components/Page';
import ImageWithFallback from '../components/ui/ImageWithFallback';
import { ArrowRightIcon, CalculatorIcon, MessageIcon } from '../components/ui/Icons';
import ListingJourney from '../components/about/ListingJourney';
import CityMap from '../components/about/CityMap';
import LiveStats from '../components/about/LiveStats';
import MortgageCalculator from '../components/about/MortgageCalculator';
import Faq from '../components/about/Faq';
import { fetchPlatformStats } from '../lib/properties';
import { SITE_IMAGES, sized } from '../lib/images';

const rise = (delay) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.7, ease: EASE_LUX, delay },
});

export default function About() {
  const { t } = useTranslation();
  const { hash } = useLocation();
  const [params] = useSearchParams();
  const [stats, setStats] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    fetchPlatformStats()
      .then((s) => alive && setStats(s))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  // "Ipotekani hisoblash" links land on #mortgage. The layout scrolls to the
  // top on every route change after this effect, so wait a frame or two.
  useEffect(() => {
    if (hash !== '#mortgage') return undefined;
    const timer = setTimeout(() => {
      document.getElementById('mortgage')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
    return () => clearTimeout(timer);
  }, [hash]);

  return (
    <Page>
      {/* ------------------------------------------------ Hero */}
      <section className="container-lux grid items-center gap-10 py-12 sm:py-16 lg:min-h-[calc(100svh-5rem)] lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:py-12">
        <div>
          <motion.p {...rise(0)} className="eyebrow">
            {t('about.hero.eyebrow')}
          </motion.p>
          <motion.h1 {...rise(0.06)} className="mt-5 text-[2.4rem] leading-[1.08] sm:text-[3.4rem] lg:text-[3.6rem] xl:text-[4rem]">
            {t('about.hero.title')}
          </motion.h1>
          <motion.p {...rise(0.12)} className="mt-6 max-w-xl text-lg leading-relaxed text-ink-soft">
            {t('about.hero.text')}
          </motion.p>
          <motion.ul {...rise(0.18)} className="mt-8 flex flex-wrap gap-2 text-sm text-ink-soft">
            {['cities', 'languages', 'currency'].map((k) => (
              <li key={k} className="rounded-full border border-beige-dark px-3.5 py-1.5">
                {t(`about.hero.facts.${k}`)}
              </li>
            ))}
          </motion.ul>
          <motion.div {...rise(0.24)} className="mt-10 flex flex-col gap-3 sm:flex-row">
            <Link to="/properties" className="btn btn-primary px-7 py-3.5">
              {t('about.hero.catalog')}
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
            <a href="#mortgage" className="btn btn-outline px-7 py-3.5">
              <CalculatorIcon className="h-4 w-4" />
              {t('about.hero.mortgage')}
            </a>
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.9, ease: EASE_LUX, delay: 0.1 }}
          className="overflow-hidden rounded-[1.25rem]"
        >
          <ImageWithFallback
            src={sized(SITE_IMAGES.apartment, 1400)}
            alt={t('about.hero.imageAlt')}
            loading="eager"
            fetchPriority="high"
            className="aspect-[4/3] lg:aspect-[4/5] lg:max-h-[calc(100svh-9rem)]"
          />
        </motion.div>
      </section>

      <ListingJourney />
      <CityMap counts={failed ? {} : stats?.cities} />
      <LiveStats stats={stats} failed={failed} />
      <MortgageCalculator initialPrice={params.get('price')} />
      <Faq />

      {/* ------------------------------------------------ CTA */}
      <section className="container-lux py-20 sm:py-28">
        <div className="flex flex-col items-start gap-8 rounded-3xl bg-band px-8 py-14 text-white sm:px-14 sm:py-16 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <h2 className="text-3xl sm:text-5xl">{t('about.cta.title')}</h2>
            <p className="mt-4 leading-relaxed text-white/70">{t('about.cta.text')}</p>
          </div>
          <Link to="/contact" className="btn btn-gold w-full px-8 py-4 sm:w-auto">
            <MessageIcon className="h-4 w-4" />
            {t('about.cta.button')}
          </Link>
        </div>
      </section>
    </Page>
  );
}
