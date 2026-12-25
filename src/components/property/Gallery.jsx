import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import ImageWithFallback from '../ui/ImageWithFallback';
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon, ExpandIcon } from '../ui/Icons';
import { photoAlt, photoProps, sized } from '../../lib/images';
import { renderOf } from '../../lib/listingRenders';

const SWIPE_PX = 60;

/** "3" or, when the room is known, "3. Yotoqxona". */
const thumbLabel = (img, i, t) => [i + 1, photoAlt(img.url, '', t)].filter(Boolean).join('. ');

function Lightbox({ images, index, onIndex, onClose, title }) {
  const { t } = useTranslation();
  const [direction, setDirection] = useState(0);
  const count = images.length;

  const go = useCallback(
    (step) => {
      setDirection(step);
      onIndex((index + step + count) % count);
    },
    [index, count, onIndex]
  );

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [go, onClose]);

  return createPortal(
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[110] flex flex-col bg-[#0f0f0f]/97 text-white"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <div className="flex items-center justify-between px-4 py-4 sm:px-8">
        <p className="text-sm tracking-[0.2em] text-white/70">
          {index + 1} / {count}
        </p>
        {renderOf(images[index].url) && (
          <p className="ml-4 flex-1 text-xs text-white/70">{t('detail.gallery.visualization')}</p>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label={t('detail.gallery.close')}
          className="flex h-11 w-11 items-center justify-center rounded-full transition-colors hover:bg-white/10"
        >
          <CloseIcon className="h-6 w-6" />
        </button>
      </div>

      <div className="relative flex flex-1 items-center justify-center overflow-hidden px-2 sm:px-20">
        <AnimatePresence initial={false} custom={direction} mode="popLayout">
          <motion.img
            key={images[index].url}
            src={sized(images[index].url, 2000)}
            alt={renderOf(images[index].url) ? photoAlt(images[index].url, title, t) : `${title} — ${index + 1}`}
            custom={direction}
            initial={{ opacity: 0, x: direction * 80 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: direction * -80 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            drag={count > 1 ? 'x' : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.6}
            onDragEnd={(_, info) => {
              if (info.offset.x < -SWIPE_PX) go(1);
              else if (info.offset.x > SWIPE_PX) go(-1);
            }}
            className="max-h-full max-w-full cursor-grab touch-pan-y rounded-lg object-contain select-none active:cursor-grabbing"
            draggable={false}
          />
        </AnimatePresence>

        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label={t('detail.gallery.prev')}
              className="absolute left-3 hidden h-12 w-12 items-center justify-center rounded-full bg-white/10 backdrop-blur transition-colors hover:bg-white/20 sm:flex"
            >
              <ChevronLeftIcon className="h-6 w-6" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label={t('detail.gallery.next')}
              className="absolute right-3 hidden h-12 w-12 items-center justify-center rounded-full bg-white/10 backdrop-blur transition-colors hover:bg-white/20 sm:flex"
            >
              <ChevronRightIcon className="h-6 w-6" />
            </button>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="flex justify-center gap-2 overflow-x-auto px-4 py-5">
          {images.map((img, i) => (
            <button
              key={img.url}
              type="button"
              onClick={() => {
                setDirection(i > index ? 1 : -1);
                onIndex(i);
              }}
              aria-label={thumbLabel(img, i, t)}
              aria-current={i === index}
              className={`h-14 w-20 shrink-0 overflow-hidden rounded-md transition-[opacity,box-shadow] duration-300 ${
                i === index ? 'opacity-100 ring-2 ring-gold' : 'opacity-50 hover:opacity-90'
              }`}
            >
              <img src={sized(img.url, 200)} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </motion.div>,
    document.body
  );
}

export default function Gallery({ images, title }) {
  const { t } = useTranslation();
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const list = images.length ? images : [{ url: null }];
  const current = list[active] ?? list[0];

  return (
    <div className="space-y-3">
      <div className="group relative overflow-hidden rounded-3xl">
        <button
          type="button"
          onClick={() => setOpen(true)}
          disabled={!images.length}
          className="block w-full cursor-zoom-in disabled:cursor-default"
          aria-label={t('detail.gallery.open')}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={current.url ?? 'empty'}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
            >
              <ImageWithFallback
                {...photoProps(current.url, 1600, '(min-width: 1024px) 60vw, 100vw')}
                alt={photoAlt(current.url, title, t)}
                loading="eager"
                className="aspect-[4/3] sm:aspect-[16/10]"
                imgClassName="transition-transform duration-[1.2s] group-hover:scale-[1.03]"
              />
            </motion.div>
          </AnimatePresence>
        </button>
        {renderOf(current.url) && (
          <span className="pointer-events-none absolute top-4 left-4 rounded-full bg-black/75 px-3 py-1.5 text-xs text-white backdrop-blur">
            {t('detail.gallery.visualization')}
          </span>
        )}
        {images.length > 0 && (
          <span className="pointer-events-none absolute right-4 bottom-4 inline-flex items-center gap-2 rounded-full bg-black/75 px-4 py-2 text-xs text-white backdrop-blur">
            <ExpandIcon className="h-4 w-4" />
            {t('detail.gallery.photos', { count: images.length })}
          </span>
        )}
      </div>

      {images.length > 1 && (
        <div className={`grid gap-2 sm:gap-3 ${images.length === 6 ? 'grid-cols-6' : 'grid-cols-5'}`}>
          {images.map((img, i) => (
            <button
              key={img.url}
              type="button"
              onClick={() => setActive(i)}
              aria-label={thumbLabel(img, i, t)}
              aria-current={i === active}
              className={`overflow-hidden rounded-xl transition-[opacity,box-shadow] duration-300 ${
                i === active ? 'ring-2 ring-ink ring-offset-2 ring-offset-ivory' : 'opacity-70 hover:opacity-100'
              }`}
            >
              <ImageWithFallback src={sized(img.url, 300)} alt="" showLabel={false} className="aspect-[4/3]" />
            </button>
          ))}
        </div>
      )}

      <AnimatePresence>
        {open && (
          <Lightbox images={images} index={active} onIndex={setActive} onClose={() => setOpen(false)} title={title} />
        )}
      </AnimatePresence>
    </div>
  );
}
