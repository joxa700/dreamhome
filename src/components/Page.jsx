import { motion } from 'framer-motion';

export const EASE_LUX = [0.22, 1, 0.36, 1];

/** Wraps every page: soft fade-and-rise entrance. */
export default function Page({ children, className = '' }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: EASE_LUX }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/** Fade-in for sections as they scroll into view. */
export function Reveal({ children, delay = 0, className = '', as = 'div' }) {
  const Tag = motion[as] ?? motion.div;
  return (
    <Tag
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.5, ease: EASE_LUX, delay }}
      className={className}
    >
      {children}
    </Tag>
  );
}
