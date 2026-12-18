import { useEffect, useRef, useState } from 'react';
import { animate, useInView, useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { CubeIcon, HomeIcon, PinIcon, TagIcon } from '../ui/Icons';

/** Counts from 0 to `value` once the number scrolls into view. */
function CountUp({ value }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (value == null || !inView) return undefined;
    if (reduce) {
      setShown(value);
      return undefined;
    }
    const controls = animate(0, value, {
      duration: Math.min(1.6, 0.6 + value / 40),
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setShown(Math.round(v)),
    });
    return () => controls.stop();
  }, [value, inView, reduce]);

  return (
    <span ref={ref} className="tabular-nums">
      {value == null ? '—' : shown}
    </span>
  );
}

function Tile({ icon: Icon, label, value, big, children }) {
  return (
    <div className="card-lux card-hover flex flex-col p-6 sm:p-7">
      <div className="flex items-center justify-between text-muted">
        <p className="text-sm">{label}</p>
        <Icon className="h-5 w-5 text-gold-dark" />
      </div>
      <p className="mt-6 font-serif text-5xl sm:text-6xl">
        {big ?? <CountUp value={value} />}
      </p>
      {children}
    </div>
  );
}

export default function LiveStats({ stats, failed }) {
  const { t } = useTranslation();
  const s = stats;
  const total = s ? s.sale + s.rent : 0;
  const salePct = total ? Math.round((s.sale / total) * 100) : 0;

  return (
    <section className="border-y border-beige bg-surface">
      <div className="container-lux py-20 sm:py-28">
        <div className="max-w-2xl">
          <p className="eyebrow">{t('about.stats.eyebrow')}</p>
          <h2 className="mt-3 text-3xl sm:text-5xl">{t('about.stats.title')}</h2>
          <p className="mt-5 leading-relaxed text-ink-soft">
            {failed ? t('about.stats.error') : t('about.stats.text')}
          </p>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:mt-16 lg:grid-cols-4">
          <Tile icon={HomeIcon} label={t('about.stats.approved')} value={s?.total} />
          <Tile icon={PinIcon} label={t('about.stats.cities')} value={s ? Object.keys(s.cities).length : null} />
          <Tile icon={CubeIcon} label={t('about.stats.tour')} value={s?.tour} />
          <Tile
            icon={TagIcon}
            label={t('about.stats.saleRent')}
            big={
              <>
                <CountUp value={s?.sale} />
                <span className="mx-2 text-beige-dark">/</span>
                <CountUp value={s?.rent} />
              </>
            }
          >
            <div
              className="mt-4 flex h-2 overflow-hidden rounded-full bg-beige"
              role="img"
              aria-label={t('about.stats.saleRentLine', { sale: s?.sale ?? 0, rent: s?.rent ?? 0 })}
            >
              <div
                className="h-full bg-[#a87d2c] transition-[width] duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ width: `${salePct}%` }}
              />
              <div className="h-full flex-1 bg-[#2a6a9a]" style={{ opacity: total ? 1 : 0 }} />
            </div>
            <div className="mt-2 flex justify-between text-xs text-muted">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#a87d2c]" />
                {t('property.listing.sale')}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#2a6a9a]" />
                {t('property.listing.rent')}
              </span>
            </div>
          </Tile>
        </div>
      </div>
    </section>
  );
}
