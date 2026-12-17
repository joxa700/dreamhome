import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { HomeIcon } from './Icons';

/**
 * <img> with a soft shimmer while loading, a fade-in when ready, and an
 * elegant placeholder if the image is missing or fails to load.
 * `className` styles the wrapper (give it a size / aspect ratio).
 */
export default function ImageWithFallback({
  src,
  alt = '',
  className = '',
  imgClassName = '',
  loading = 'lazy',
  showLabel = true,
  ...rest
}) {
  const { t } = useTranslation();
  const [status, setStatus] = useState(src ? 'loading' : 'error');
  const imgRef = useRef(null);

  useEffect(() => {
    if (!src) {
      setStatus('error');
      return;
    }
    // Already in the browser cache → no load event will be missed.
    const img = imgRef.current;
    setStatus(img?.complete && img.naturalWidth > 0 ? 'loaded' : 'loading');
  }, [src]);

  return (
    <div className={`relative overflow-hidden bg-beige/50 ${className}`}>
      {src && status !== 'error' && (
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          loading={loading}
          decoding="async"
          onLoad={() => setStatus('loaded')}
          onError={() => setStatus('error')}
          className={`h-full w-full object-cover transition-opacity duration-700 ${
            status === 'loaded' ? 'opacity-100' : 'opacity-0'
          } ${imgClassName}`}
          {...rest}
        />
      )}
      {status === 'loading' && <div aria-hidden className="absolute inset-0 animate-pulse bg-beige/70" />}
      {status === 'error' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-beige/60 to-ivory text-muted">
          <HomeIcon className="h-8 w-8" />
          {showLabel && <span className="text-xs tracking-wide">{t('common.imageUnavailable')}</span>}
        </div>
      )}
    </div>
  );
}
