import { useId } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../context/ThemeContext';

const RAYS = [0, 45, 90, 135, 180, 225, 270, 315];

/** Sun ⇄ moon: the disc grows and a bite slides in, the rays fold away. */
export default function ThemeToggle({ className = '' }) {
  const { t } = useTranslation();
  const { theme, toggle } = useTheme();
  const dark = theme === 'dark';
  const maskId = `theme-moon-${useId().replace(/:/g, '')}`;
  const spring = { type: 'spring', stiffness: 260, damping: 22 };

  return (
    <button
      type="button"
      onClick={toggle}
      role="switch"
      aria-checked={dark}
      aria-label={dark ? t('nav.themeToLight') : t('nav.themeToDark')}
      title={dark ? t('nav.themeToLight') : t('nav.themeToDark')}
      className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-beige bg-surface/70 text-ink-soft transition-colors hover:border-beige-dark hover:text-ink ${className}`}
    >
      <svg viewBox="0 0 24 24" className="h-[1.2rem] w-[1.2rem]" fill="none" aria-hidden>
        <mask id={maskId}>
          <rect x="0" y="0" width="24" height="24" fill="#fff" />
          <motion.circle r="7" fill="#000" initial={false} animate={{ cx: dark ? 17 : 30, cy: dark ? 6 : -6 }} transition={spring} />
        </mask>
        <motion.circle
          cx="12"
          cy="12"
          fill="currentColor"
          mask={`url(#${maskId})`}
          initial={false}
          animate={{ r: dark ? 8.5 : 4.6 }}
          transition={spring}
        />
        <motion.g
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          style={{ transformOrigin: '12px 12px' }}
          initial={false}
          animate={{ opacity: dark ? 0 : 1, scale: dark ? 0.4 : 1, rotate: dark ? 90 : 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        >
          {RAYS.map((a) => (
            <line key={a} x1="12" y1="2.6" x2="12" y2="4.6" transform={`rotate(${a} 12 12)`} />
          ))}
        </motion.g>
      </svg>
    </button>
  );
}
