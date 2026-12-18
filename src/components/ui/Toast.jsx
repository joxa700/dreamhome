import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { SparkIcon } from './Icons';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  const show = useCallback(
    (message, { duration = 3200 } = {}) => {
      const id = nextId.current++;
      // Same message twice in a row → don't stack duplicates.
      setToasts((list) => [...list.filter((t) => t.message !== message), { id, message }].slice(-3));
      setTimeout(() => dismiss(id), duration);
    },
    [dismiss]
  );

  const value = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        style={{ bottom: 'calc(1.25rem + var(--dh-bottom-bar, 0px))' }}
        className="pointer-events-none fixed inset-x-0 z-[120] flex flex-col items-center gap-2 px-4 transition-[bottom] duration-300"
      >
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.3 }}
              className="pointer-events-auto flex max-w-md items-center gap-3 rounded-full bg-ink px-5 py-3 text-sm text-on-ink shadow-xl shadow-ink/20"
              role="status"
              onClick={() => dismiss(t.id)}
            >
              <SparkIcon className="h-4 w-4 shrink-0 text-gold" />
              {t.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}
