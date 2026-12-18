import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { DOT, LETTER_PATHS, LOGO_VIEWBOX, ROOF_PATHS, ROOF_STROKE } from '../brand/logoData';
import { GOLD } from '../brand/LogoSvg';

const EASE = [0.22, 1, 0.36, 1];
const SHOW_MS = 2150; // when the logo starts leaving (the whole intro is ~2.8 s)

/**
 * Cinematic intro: the roof draws itself, the letters open up one by one,
 * the gold dot drops in, then the logo lifts away and the video appears.
 * Any click or key skips it. `onDone` is called once, when it starts leaving.
 */
export default function AuthIntro({ show, onDone }) {
  useEffect(() => {
    if (!show) return undefined;
    const timer = setTimeout(onDone, SHOW_MS);
    const skip = (e) => {
      if (e.type === 'keydown' && ['Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
      onDone();
    };
    window.addEventListener('keydown', skip);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', skip);
    };
  }, [show, onDone]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="intro"
          role="presentation"
          onClick={onDone}
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.7, ease: EASE }}
          className="fixed inset-0 z-[70] flex cursor-pointer items-center justify-center bg-[#0b0a09] px-6"
        >
          <motion.svg
            viewBox={LOGO_VIEWBOX}
            aria-hidden="true"
            className="h-auto w-[min(82vw,680px)] text-ivory"
            exit={{ y: -36, scale: 0.94, opacity: 0 }}
            transition={{ duration: 0.6, ease: EASE }}
          >
            <g fill="none" stroke="currentColor" strokeWidth={ROOF_STROKE} strokeLinejoin="miter" strokeMiterlimit="10">
              {ROOF_PATHS.map((d, i) => (
                <motion.path
                  key={d}
                  d={d}
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.75, delay: i * 0.22, ease: [0.45, 0, 0.2, 1] }}
                />
              ))}
            </g>
            <g fill="currentColor">
              {LETTER_PATHS.map((d, i) => (
                <motion.path
                  key={i}
                  d={d}
                  // Letters start squeezed towards the centre and open up: the tracking animates.
                  initial={{ opacity: 0, x: (4 - i) * 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.65, delay: 0.7 + i * 0.055, ease: EASE }}
                />
              ))}
            </g>
            <motion.circle
              cx={DOT.cx}
              r={DOT.r}
              fill={GOLD}
              initial={{ cy: DOT.cy - 150, opacity: 0 }}
              animate={{ cy: DOT.cy, opacity: 1 }}
              transition={{
                cy: { type: 'spring', stiffness: 320, damping: 11, delay: 1.3 },
                opacity: { duration: 0.15, delay: 1.3 },
              }}
            />
          </motion.svg>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
