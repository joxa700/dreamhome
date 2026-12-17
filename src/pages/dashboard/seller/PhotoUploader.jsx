import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../../components/ui/Toast';
import { CameraIcon, ChevronLeftIcon, ChevronRightIcon, CloseIcon, SparkIcon } from '../../../components/ui/Icons';
import { compressPhoto, MAX_PHOTOS } from '../../../lib/listings';
import { sized } from '../../../lib/images';

const ACCEPT = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/heic', 'image/heif'];
const MAX_INPUT_MB = 25;
let keySeq = 0;

export const photoFromImage = (img) => ({ key: `img-${img.id}`, kind: 'existing', id: img.id, url: img.url, preview: img.url, status: 'ready' });

const move = (list, from, to) => {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};

/**
 * photos: [{ key, kind: 'existing'|'new', url?, blob?, preview, status: 'compressing'|'ready' }]
 * The first photo is the cover.
 */
export default function PhotoUploader({ photos, onChange, error }) {
  const { t } = useTranslation();
  const toast = useToast();
  const inputRef = useRef(null);
  const [over, setOver] = useState(false);
  const [dragIndex, setDragIndex] = useState(null);
  const photosRef = useRef(photos);
  photosRef.current = photos;

  // Several compressions can finish before the next render: always build on the latest list.
  const commit = (list) => {
    photosRef.current = list;
    onChange(list);
  };
  const patch = (key, fields) => commit(photosRef.current.map((p) => (p.key === key ? { ...p, ...fields } : p)));

  const addFiles = (fileList) => {
    const files = [...fileList];
    const valid = files.filter(
      (f) => (ACCEPT.includes(f.type) || f.type.startsWith('image/')) && f.size <= MAX_INPUT_MB * 1024 * 1024
    );
    if (valid.length < files.length) toast.show(t('listingForm.photos.badFile', { mb: MAX_INPUT_MB }));

    const room = MAX_PHOTOS - photosRef.current.length;
    if (room <= 0) return toast.show(t('listingForm.photos.limit', { max: MAX_PHOTOS }));
    if (valid.length > room) toast.show(t('listingForm.photos.limit', { max: MAX_PHOTOS }));
    const accepted = valid.slice(0, room);
    if (!accepted.length) return;

    const added = accepted.map((file) => ({
      key: `new-${++keySeq}`,
      kind: 'new',
      preview: URL.createObjectURL(file),
      status: 'compressing',
      file,
    }));
    commit([...photosRef.current, ...added]);

    added.forEach(async (item) => {
      try {
        const blob = await compressPhoto(item.file);
        URL.revokeObjectURL(item.preview);
        patch(item.key, { blob, file: undefined, preview: URL.createObjectURL(blob), status: 'ready' });
      } catch {
        URL.revokeObjectURL(item.preview);
        commit(photosRef.current.filter((p) => p.key !== item.key));
        toast.show(t('listingForm.photos.compressError', { name: item.file.name }));
      }
    });
  };

  const remove = (key) => {
    const item = photosRef.current.find((p) => p.key === key);
    if (item?.kind === 'new') URL.revokeObjectURL(item.preview);
    commit(photosRef.current.filter((p) => p.key !== key));
    toast.show(t('listingForm.photos.removed'));
  };

  const makeCover = (index) => {
    commit(move(photosRef.current, index, 0));
    toast.show(t('listingForm.photos.coverSet'));
  };

  const shift = (index, step) => {
    const to = index + step;
    if (to < 0 || to >= photosRef.current.length) return;
    commit(move(photosRef.current, index, to));
  };

  const onDrop = (e) => {
    e.preventDefault();
    setOver(false);
    if (dragIndex != null) return; // a tile was reordered, not a file dropped
    if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
  };

  const full = photos.length >= MAX_PHOTOS;

  return (
    <div className="space-y-5">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (dragIndex == null) setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        className={`flex flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed px-6 py-10 text-center transition-colors duration-300 ${
          over ? 'border-gold bg-[#f6efe0]' : error ? 'border-[#d9a49c] bg-white' : 'border-beige-dark bg-white'
        }`}
      >
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-ivory text-gold-dark">
          <CameraIcon className="h-6 w-6" />
        </span>
        <p className="font-medium">{t('listingForm.photos.drop')}</p>
        <p className="max-w-sm text-sm text-ink-soft">{t('listingForm.photos.hint', { max: MAX_PHOTOS })}</p>
        <button type="button" disabled={full} onClick={() => inputRef.current?.click()} className="btn btn-outline mt-1">
          {t('listingForm.photos.choose')}
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            addFiles(e.target.files ?? []);
            e.target.value = '';
          }}
        />
        <p className="text-xs text-muted">{t('listingForm.photos.count', { count: photos.length, max: MAX_PHOTOS })}</p>
      </div>
      {error && (
        <p role="alert" className="text-[0.8rem] text-[#b4483c]">
          {error}
        </p>
      )}

      {photos.length > 0 && (
        <>
          <p className="text-sm text-ink-soft">{t('listingForm.photos.reorderHint')}</p>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            <AnimatePresence initial={false}>
              {photos.map((photo, i) => (
                <motion.li
                  key={photo.key}
                  layout
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: dragIndex === i ? 0.4 : 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.25 }}
                  draggable={photo.status === 'ready'}
                  onDragStart={(e) => {
                    setDragIndex(i);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragEnd={() => setDragIndex(null)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragIndex != null && dragIndex !== i) {
                      commit(move(photosRef.current, dragIndex, i));
                      setDragIndex(i);
                    }
                  }}
                  className={`group relative aspect-[4/3] cursor-grab overflow-hidden rounded-2xl bg-beige/60 active:cursor-grabbing ${
                    i === 0 ? 'ring-2 ring-gold ring-offset-2 ring-offset-white' : ''
                  }`}
                >
                  <img
                    src={photo.kind === 'existing' ? sized(photo.preview, 500) : photo.preview}
                    alt={t('listingForm.photos.alt', { n: i + 1 })}
                    draggable={false}
                    className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03] ${
                      photo.status === 'compressing' ? 'opacity-50 blur-[1px]' : ''
                    }`}
                  />

                  {photo.status === 'compressing' && (
                    <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs text-ink">
                      <span className="h-6 w-6 animate-spin rounded-full border-2 border-white/60 border-t-gold" />
                      {t('listingForm.photos.compressing')}
                    </span>
                  )}

                  {i === 0 ? (
                    <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-gold px-2.5 py-1 text-[0.6rem] font-medium tracking-[0.14em] text-white uppercase">
                      <SparkIcon className="h-3 w-3" />
                      {t('listingForm.photos.cover')}
                    </span>
                  ) : (
                    <span className="absolute top-2 left-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-white/90 px-1.5 text-[0.7rem] font-medium text-ink">
                      {i + 1}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => remove(photo.key)}
                    aria-label={t('listingForm.photos.remove', { n: i + 1 })}
                    className="absolute top-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-ink transition-colors hover:bg-[#a2473c] hover:text-white"
                  >
                    <CloseIcon className="h-4 w-4" />
                  </button>

                  {photo.status === 'ready' && (
                    <div className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => shift(i, -1)}
                        disabled={i === 0}
                        aria-label={t('listingForm.photos.left', { n: i + 1 })}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-ink disabled:opacity-40"
                      >
                        <ChevronLeftIcon className="h-4 w-4" />
                      </button>
                      {i !== 0 && (
                        <button
                          type="button"
                          onClick={() => makeCover(i)}
                          className="rounded-full bg-ink/85 px-3 py-1.5 text-[0.7rem] text-white backdrop-blur transition-colors hover:bg-ink"
                        >
                          {t('listingForm.photos.makeCover')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => shift(i, 1)}
                        disabled={i === photos.length - 1}
                        aria-label={t('listingForm.photos.right', { n: i + 1 })}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-ink disabled:opacity-40"
                      >
                        <ChevronRightIcon className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </>
      )}
    </div>
  );
}
