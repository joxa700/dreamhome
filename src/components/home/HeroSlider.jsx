import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { HERO_SLIDES, PHONE_MEDIA, PHONE_SIZES, WIDE_SIZES } from '../../lib/heroSlides';

const HOLD = 6000;
const COUNT = HERO_SLIDES.length;

/**
 * Background photos of the home hero with their dots. Everything is absolutely
 * positioned, so the title and the search panel never move.
 * The photos load one after another: the next one starts when the previous is in.
 */
export default function HeroSlider() {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  // Photos on screen, the last one on top. During a crossfade the old photo stays
  // fully opaque underneath, so the picture never dips to the background colour.
  const [stack, setStack] = useState([0]);
  const [mounted, setMounted] = useState(1);
  const [ready, setReady] = useState([]);
  const wanted = useRef(null); // a dot clicked before its photo was in

  const current = stack[stack.length - 1];
  let next = null;
  for (let step = 1; step < COUNT && next === null; step += 1) {
    const i = (current + step) % COUNT;
    if (ready.includes(i)) next = i;
  }

  const show = (i) => setStack((s) => (s[s.length - 1] === i ? s : [...s.filter((x) => x !== i), i]));

  useEffect(() => {
    if (reduced || next === null) return undefined;
    const timer = setTimeout(() => show(next), HOLD);
    return () => clearTimeout(timer);
  }, [current, next, reduced]);

  const pick = (i) => {
    wanted.current = ready.includes(i) ? null : i;
    if (ready.includes(i)) show(i);
    else setMounted((m) => Math.max(m, i + 1));
  };

  const settled = (i, ok) => {
    if (ok) {
      setReady((r) => (r.includes(i) ? r : [...r, i]));
      if (wanted.current === i) {
        wanted.current = null;
        show(i);
      }
    }
    setMounted((m) => Math.max(m, Math.min(i + 2, COUNT)));
  };

  return (
    <>
      <div aria-hidden className="absolute inset-0 isolate bg-[#24221f]">
        {HERO_SLIDES.slice(0, mounted).map((slide, i) => {
          const order = stack.indexOf(i);
          const visible = order > -1;
          return (
            <div
              key={slide.key}
              data-slide={slide.key}
              style={{ zIndex: order + 1 }}
              className={`absolute inset-0 overflow-hidden ${
                visible ? 'opacity-100 transition-opacity duration-[1600ms] ease-in-out' : 'opacity-0'
              }`}
              onTransitionEnd={(e) => {
                if (e.target === e.currentTarget && i === current) setStack([i]);
              }}
            >
              <picture>
                <source media={PHONE_MEDIA} srcSet={slide.tall} sizes={PHONE_SIZES} type="image/webp" />
                <img
                  src={slide.src}
                  srcSet={slide.wide}
                  sizes={WIDE_SIZES}
                  alt=""
                  decoding="async"
                  fetchPriority={i === 0 ? 'high' : 'low'}
                  onLoad={(e) => {
                    // Decoded in advance, so the crossfade does not stutter.
                    const done = () => settled(i, true);
                    e.currentTarget.decode().then(done, done);
                  }}
                  onError={() => settled(i, false)}
                  className={`h-full w-full object-cover ${visible ? 'hero-zoom' : ''}`}
                />
              </picture>
              <div className={`hero-scrim hero-scrim-${slide.scrim} absolute inset-0`} />
            </div>
          );
        })}
      </div>

      {/* In the gap between the text and the search panel, which overlaps the hero by 12 / 10 / 8 rem. */}
      <div className="absolute inset-x-0 bottom-[12.25rem] z-10 sm:bottom-[10.25rem] lg:bottom-[8.25rem]">
        <div role="group" aria-label={t('home.heroSlides.label')} className="flex justify-center">
          {HERO_SLIDES.map((slide, i) => (
            <button
              key={slide.key}
              type="button"
              onClick={() => pick(i)}
              aria-label={t('home.heroSlides.goTo', { number: i + 1, total: COUNT })}
              aria-current={i === current || undefined}
              className="group flex h-6 w-6 items-center justify-center focus-visible:outline-offset-0"
            >
              <span
                className={`h-2 w-2 rounded-full shadow-[0_0_3px_rgb(0_0_0/0.5)] transition-[background-color,scale] duration-500 ${
                  i === current ? 'scale-125 bg-white' : 'bg-white/50 group-hover:bg-white/80'
                }`}
              />
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
