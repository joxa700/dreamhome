import { useEffect, useRef, useState } from 'react';

const POSTER = '/brand/hero-poster.webp';

/**
 * Full-screen cinematic ground of the auth pages. The poster (first frame of
 * the video) is on screen at once; the video is only mounted after the intro
 * (`play`) and fades in when it really plays. Reduced motion: poster only.
 * Phones (< 768px) get the smaller file.
 */
export default function AuthBackdrop({ play, reduced }) {
  const ref = useRef(null);
  const [ready, setReady] = useState(false);
  const mobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches;
  const base = mobile ? '/brand/hero-mobile' : '/brand/hero';
  const mounted = play && !reduced;

  useEffect(() => {
    const v = ref.current;
    if (!v) return undefined;
    const on = () => setReady(true);
    v.addEventListener('playing', on);
    // `autoPlay` can be refused (data saver, low power): the poster simply stays.
    v.play?.().catch(() => {});
    return () => v.removeEventListener('playing', on);
  }, [mounted]);

  return (
    <div aria-hidden className="fixed inset-0 -z-10 overflow-hidden bg-[#0b0a09]">
      <img
        src={POSTER}
        alt=""
        width="1920"
        height="1080"
        fetchPriority="high"
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover brightness-105"
      />
      {mounted && (
        <video
          ref={ref}
          muted
          loop
          autoPlay
          playsInline
          preload="auto"
          poster={POSTER}
          className={`absolute inset-0 h-full w-full object-cover brightness-105 transition-opacity duration-[1400ms] ease-out ${
            ready ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <source src={`${base}.webm`} type="video/webm" />
          <source src={`${base}.mp4`} type="video/mp4" />
        </video>
      )}
      {/* Charcoal veil: the text and the glass are always readable. */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#0b0a09]/80 via-[#0b0a09]/10 to-[#0b0a09]/25" />
      <div className="absolute inset-0 hidden bg-gradient-to-r from-[#0b0a09]/70 via-[#0b0a09]/15 to-transparent lg:block" />
    </div>
  );
}
