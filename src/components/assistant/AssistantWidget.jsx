import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { AUTH_PATHS } from '../../layouts/AuthShell';
import { askAssistant } from '../../lib/assistant';
import { HomeSearchIcon } from '../ui/Icons';
import { useDodge } from './useDodge';

// The chat itself loads on the first click.
const ChatPanel = lazy(() => import('./ChatPanel'));

// Full-screen 3D pages have their own controls in the corner; the staff
// dashboards have long forms with a save bar there.
const HIDDEN = [/^\/properties\/[^/]+\/tour\/?$/, /^\/interior\/(showroom|planner)\/?$/, /^\/(admin|seller)(\/|$)/];

/**
 * The chat button in the corner. Mounted next to the routes, so a conversation
 * survives moving between pages; it is kept in memory only.
 */
export default function AssistantWidget() {
  const { session } = useAuth();
  const { pathname } = useLocation();
  const userId = session?.user?.id;
  if (!userId || AUTH_PATHS.includes(pathname)) return null;
  // Another user starts with an empty chat.
  return <Assistant key={userId} hidden={HIDDEN.some((re) => re.test(pathname))} />;
}

function Assistant({ hidden }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  // { id, text, answer | error | neither while waiting }
  const [turns, setTurns] = useState([]);
  const [left, setLeft] = useState(null);
  const button = useRef(null);
  const nextId = useRef(1);
  const busy = turns.some((turn) => !turn.answer && !turn.error);

  const ask = useCallback(
    async (text) => {
      const id = nextId.current++;
      const history = turns.filter((turn) => turn.answer).map((turn) => ({ text: turn.text, plan: turn.answer.plan }));
      // A question that failed is replaced by the new one.
      setTurns((list) => [...list.filter((turn) => !(turn.error && turn.text === text)), { id, text }]);
      const settle = (patch) => setTurns((list) => list.map((turn) => (turn.id === id ? { ...turn, ...patch } : turn)));
      try {
        const answer = await askAssistant(text, history);
        setLeft(answer.remaining);
        settle({ answer });
      } catch (err) {
        if (err.code === 'daily_limit') setLeft(0);
        else if (Number.isInteger(err.details?.remaining)) setLeft(err.details.remaining);
        settle({ error: { code: err.code ?? 'generic', limit: err.details?.limit } });
      }
    },
    [turns]
  );

  const close = useCallback(() => setOpen(false), []);

  // Closing the chat puts the focus back on its button.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !open) button.current?.focus({ preventScroll: true });
    wasOpen.current = open;
  }, [open]);

  useDodge(!hidden);

  if (hidden) return null;
  return (
    <>
      {!open && (
        <button
          ref={button}
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t('assistant.open')}
          data-floating=""
          style={{
            bottom: 'calc(max(1.25rem, env(safe-area-inset-bottom)) + var(--dh-bottom-bar, 0px))',
            transform: 'translateY(var(--dh-dodge, 0px))',
          }}
          className="fixed right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full border border-transparent bg-band text-gold shadow-xl shadow-black/20 transition-[transform,translate,scale,background-color,bottom] duration-300 hover:-translate-y-px hover:bg-black active:scale-95 sm:right-8 [html.dark_&]:border-gold/40"
        >
          <HomeSearchIcon className="h-7 w-7" />
        </button>
      )}
      {open && (
        <Suspense fallback={null}>
          <ChatPanel turns={turns} busy={busy} left={left} onAsk={ask} onClear={() => setTurns([])} onClose={close} />
        </Suspense>
      )}
    </>
  );
}
