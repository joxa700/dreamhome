import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useScroll, useSpring } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { EASE_LUX } from '../Page';
import {
  CheckIcon,
  ClipboardCheckIcon,
  CloseIcon,
  HomeIcon,
  MessageIcon,
  PinIcon,
  PlusIcon,
  SendIcon,
  ShieldIcon,
} from '../ui/Icons';

/*
 * "E'lonning yo'li": five steps of a listing's life on the platform.
 * The step in the middle of the viewport lights up; on desktop its UI
 * illustration sits in a sticky panel, on phones it is shown inline.
 */

const STEPS = [
  { key: 'submit', icon: PlusIcon },
  { key: 'review', icon: ShieldIcon },
  { key: 'catalog', icon: HomeIcon },
  { key: 'lead', icon: MessageIcon },
  { key: 'telegram', icon: SendIcon },
];

/* ------------------------------------------------------------ mock UI */

function MockShell({ children }) {
  return (
    <div className="w-full max-w-sm rounded-2xl border border-beige bg-surface p-5 shadow-[0_24px_50px_-30px_rgb(31_31_31/0.35)]">
      {children}
    </div>
  );
}

function MockField({ label, value }) {
  return (
    <div>
      <p className="text-[0.7rem] text-muted">{label}</p>
      <p className="mt-1 rounded-lg border border-beige-dark px-3 py-2 text-sm text-ink">{value}</p>
    </div>
  );
}

function MockSubmit() {
  const { t } = useTranslation();
  return (
    <MockShell>
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">{t('about.journey.mock.formTitle')}</p>
        <p className="text-xs text-muted tabular-nums">3 / 5</p>
      </div>
      <div className="mt-2 h-1 rounded-full bg-beige">
        <div className="h-1 w-3/5 rounded-full bg-gold" />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <MockField label={t('about.journey.mock.price')} value="$125,000" />
        <MockField label={t('about.journey.mock.area')} value="120 m²" />
      </div>
      <p className="mt-4 text-[0.7rem] text-muted">{t('about.journey.mock.photos')}</p>
      <div className="mt-1.5 grid grid-cols-4 gap-2">
        {['bg-beige-dark', 'bg-beige', 'bg-beige', 'border border-dashed border-beige-dark'].map((c, i) => (
          <div key={i} className={`aspect-square rounded-lg ${c} ${i === 3 ? 'flex items-center justify-center text-muted' : ''}`}>
            {i === 3 && <PlusIcon className="h-4 w-4" />}
          </div>
        ))}
      </div>
      <div className="mt-5 rounded-full bg-ink py-2.5 text-center text-xs font-medium text-on-ink">
        {t('about.journey.mock.send')}
      </div>
    </MockShell>
  );
}

function MockReview() {
  const { t } = useTranslation();
  return (
    <MockShell>
      <div className="flex items-start gap-3">
        <div className="h-14 w-16 shrink-0 rounded-lg bg-beige-dark" />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{t('about.journey.mock.listingTitle')}</p>
          <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-[#f6efe0] px-2.5 py-1 text-[0.7rem] font-medium text-gold-dark">
            <span className="h-1.5 w-1.5 rounded-full bg-gold" />
            {t('listing.status.pending')}
          </span>
        </div>
      </div>
      <ul className="mt-4 space-y-2 border-t border-beige pt-4 text-xs text-ink-soft">
        {['checkPhotos', 'checkPrice', 'checkAddress'].map((k) => (
          <li key={k} className="flex items-center gap-2">
            <CheckIcon className="h-3.5 w-3.5 text-[#3f6b4a]" />
            {t(`about.journey.mock.${k}`)}
          </li>
        ))}
      </ul>
      <div className="mt-5 grid grid-cols-2 gap-2 text-xs font-medium">
        <span className="flex items-center justify-center gap-1.5 rounded-full bg-[#3f6b4a] py-2.5 text-white">
          <CheckIcon className="h-3.5 w-3.5" />
          {t('about.journey.mock.approve')}
        </span>
        <span className="flex items-center justify-center gap-1.5 rounded-full border border-[#b4483c] py-2.5 text-[#a2473c]">
          <CloseIcon className="h-3.5 w-3.5" />
          {t('about.journey.mock.reject')}
        </span>
      </div>
    </MockShell>
  );
}

function MockCatalog() {
  const { t } = useTranslation();
  return (
    <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-beige bg-surface shadow-[0_24px_50px_-30px_rgb(31_31_31/0.35)]">
      <div className="relative aspect-[16/10] bg-gradient-to-br from-beige to-beige-dark">
        <span className="absolute top-3 left-3 rounded-full bg-ink px-2.5 py-1 text-[0.7rem] font-medium text-on-ink">
          {t('property.listing.sale')}
        </span>
        <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-[#eef4ef] px-2.5 py-1 text-[0.7rem] font-medium text-[#3f6b4a]">
          <CheckIcon className="h-3 w-3" />
          {t('listing.status.approved')}
        </span>
      </div>
      <div className="p-5">
        <p className="font-serif text-xl">$125,000</p>
        <p className="mt-1 text-sm">{t('about.journey.mock.listingTitle')}</p>
        <p className="mt-2 flex items-center gap-1 text-xs text-muted">
          <PinIcon className="h-3.5 w-3.5 text-gold" />
          {t('about.journey.mock.place')}
        </p>
      </div>
    </div>
  );
}

function MockLead() {
  const { t } = useTranslation();
  return (
    <MockShell>
      <p className="font-serif text-lg">{t('detail.actions.contact')}</p>
      <div className="mt-4 space-y-3">
        <MockField label={t('about.journey.mock.name')} value={t('about.journey.mock.nameValue')} />
        <MockField label={t('about.journey.mock.phone')} value="+998 90 ___ __ __" />
      </div>
      <div className="mt-5 rounded-full bg-ink py-2.5 text-center text-xs font-medium text-on-ink">
        {t('about.journey.mock.sendLead')}
      </div>
    </MockShell>
  );
}

function MockTelegram() {
  const { t } = useTranslation();
  return (
    <div className="w-full max-w-sm rounded-2xl bg-[#e9e4da] p-4 shadow-[0_24px_50px_-30px_rgb(31_31_31/0.35)]">
      <div className="flex items-center gap-3 rounded-xl bg-surface/70 px-3 py-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-on-ink">
          <SendIcon className="h-4 w-4" />
        </span>
        <div>
          <p className="text-sm font-medium">{t('about.journey.mock.chat')}</p>
          <p className="text-[0.7rem] text-muted">{t('about.journey.mock.bot')}</p>
        </div>
      </div>
      <div className="mt-4 mr-6 rounded-2xl rounded-tl-md bg-surface p-4 text-xs leading-relaxed text-ink-soft">
        <p className="font-medium text-ink">{t('about.journey.mock.newLead')}</p>
        <p className="mt-2">{t('about.journey.mock.listingTitle')}</p>
        <p>{t('about.journey.mock.nameValue')} · +998 90 ••• •• ••</p>
        <p className="mt-2 text-right text-[0.65rem] text-muted tabular-nums">14:05</p>
      </div>
      <div className="mt-2 ml-auto w-fit rounded-full bg-surface/70 px-3 py-1.5 text-[0.7rem] text-ink-soft">
        <ClipboardCheckIcon className="mr-1 inline h-3.5 w-3.5 align-[-3px] text-gold-dark" />
        {t('about.journey.mock.inCabinet')}
      </div>
    </div>
  );
}

const MOCKS = {
  submit: MockSubmit,
  review: MockReview,
  catalog: MockCatalog,
  lead: MockLead,
  telegram: MockTelegram,
};

/* ------------------------------------------------------------ steps */

function Step({ index, step, active, onActive }) {
  const { t } = useTranslation();
  const ref = useRef(null);
  // A step counts as current while it crosses the middle band of the viewport.
  const inView = useInView(ref, { margin: '-45% 0px -45% 0px' });
  useEffect(() => {
    if (inView) onActive(index);
  }, [inView, index, onActive]);

  const Icon = step.icon;
  const Mock = MOCKS[step.key];
  const lit = index <= active;

  return (
    <li ref={ref} className="relative pl-16 lg:flex lg:min-h-[54vh] lg:items-center lg:pl-20">
      <span
        className={`absolute top-0 left-0 flex h-11 w-11 items-center justify-center rounded-full border transition-colors duration-500 lg:top-1/2 lg:left-1.5 lg:-translate-y-1/2 ${
          lit ? 'border-gold bg-gold text-white' : 'border-beige-dark bg-ivory text-muted'
        }`}
      >
        <Icon className="h-5 w-5" />
      </span>
      <div
        className={`min-w-0 transition-opacity duration-500 ${index === active ? 'opacity-100' : 'opacity-100 lg:opacity-40'}`}
      >
        <p className="font-serif text-lg text-gold-dark tabular-nums">0{index + 1}</p>
        <h3 className="mt-2 text-2xl sm:text-3xl">{t(`about.journey.steps.${step.key}.title`)}</h3>
        <p className="mt-3 max-w-md leading-relaxed text-ink-soft">{t(`about.journey.steps.${step.key}.text`)}</p>
        <div className="mt-6 flex lg:hidden">
          <Mock />
        </div>
      </div>
    </li>
  );
}

export default function ListingJourney() {
  const { t } = useTranslation();
  const [active, setActive] = useState(0);
  const listRef = useRef(null);
  const { scrollYProgress } = useScroll({ target: listRef, offset: ['start center', 'end center'] });
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30, restDelta: 0.001 });
  const ActiveMock = MOCKS[STEPS[active].key];

  return (
    <section className="border-y border-beige bg-surface">
      <div className="container-lux py-20 sm:py-28">
        <div className="max-w-2xl">
          <p className="eyebrow">{t('about.journey.eyebrow')}</p>
          <h2 className="mt-3 text-3xl sm:text-5xl">{t('about.journey.title')}</h2>
          <p className="mt-5 leading-relaxed text-ink-soft">{t('about.journey.text')}</p>
        </div>

        <div className="mt-14 grid gap-12 lg:mt-8 lg:grid-cols-2 lg:gap-16">
          <div className="relative min-w-0">
            {/* Progress rail behind the step icons */}
            <div aria-hidden="true" className="absolute top-0 bottom-0 left-[21px] w-px bg-beige lg:left-[27px]">
              <motion.div style={{ scaleY: progress }} className="h-full w-full origin-top bg-gold" />
            </div>
            <ol ref={listRef} className="space-y-14 lg:space-y-0">
              {STEPS.map((step, i) => (
                <Step key={step.key} index={i} step={step} active={active} onActive={setActive} />
              ))}
            </ol>
          </div>

          <div className="hidden lg:block">
            <div className="sticky top-[calc(50vh-13rem)] flex h-[26rem] items-center justify-center rounded-[1.25rem] bg-ivory">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={active}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.45, ease: EASE_LUX }}
                  className="flex w-full justify-center px-10"
                >
                  <ActiveMock />
                </motion.div>
              </AnimatePresence>
              <p className="absolute right-6 bottom-5 text-xs text-muted tabular-nums">
                0{active + 1} / 0{STEPS.length}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
