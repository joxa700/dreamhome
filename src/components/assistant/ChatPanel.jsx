import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import Answer, { ErrorAnswer } from './Answer';
import { EASE_LUX } from '../Page';
import { CloseIcon, SendIcon, TrashIcon } from '../ui/Icons';
import { MESSAGE_MAX } from '../../lib/assistant';

const PHONE = '(max-width: 639px)';
const isPhone = () => window.matchMedia(PHONE).matches;

/** On a phone the panel fills what the on-screen keyboard leaves free. */
function useVisibleViewport() {
  const [box, setBox] = useState(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return undefined;
    const update = () => setBox(isPhone() ? { top: vv.offsetTop, height: vv.height } : null);
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, []);
  return box;
}

export default function ChatPanel({ turns, busy, left, onAsk, onClear, onClose }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState('');
  const box = useVisibleViewport();
  const input = useRef(null);
  const list = useRef(null);
  const last = useRef(null);
  const text = draft.trim();

  useEffect(() => {
    // On a phone the keyboard would cover the examples.
    if (!isPhone()) input.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      // A dialog opened above the chat closes first.
      if (e.key === 'Escape' && !document.querySelector('[aria-modal="true"]')) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  // The page behind a full-screen chat must not scroll.
  useEffect(() => {
    if (!isPhone()) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // The newest question stays at the top, its answer below it.
  const newest = turns.at(-1);
  useLayoutEffect(() => {
    if (last.current) list.current.scrollTop = last.current.offsetTop - 16;
  }, [newest?.id, newest?.answer, newest?.error]);

  // The field grows with the text, up to four lines or so.
  useLayoutEffect(() => {
    const el = input.current;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight + 2, 120)}px`;
  }, [draft]);

  const send = (value) => {
    if (busy || !value) return;
    onAsk(value);
    setDraft('');
  };
  const submit = (e) => {
    e.preventDefault();
    send(text);
  };
  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
  };
  // A link on a phone leads to a page the chat covers.
  const onNavigate = () => isPhone() && onClose();

  return (
    <motion.section
      role="dialog"
      aria-label={t('assistant.title')}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE_LUX }}
      style={box ? { top: box.top, height: box.height } : undefined}
      className="assistant-panel fixed z-[94] flex flex-col overflow-hidden bg-ivory max-sm:inset-x-0 max-sm:top-0 max-sm:h-dvh sm:right-8 sm:w-[25rem] sm:rounded-3xl sm:border sm:border-beige-dark sm:shadow-2xl sm:shadow-black/25"
    >
      <header className="flex items-center gap-1 border-b border-beige bg-surface py-3 pr-2 pl-5">
        <div className="min-w-0 flex-1">
          <h2 className="font-sans text-base font-semibold text-ink">{t('assistant.title')}</h2>
          <p className="truncate text-xs text-muted">{t('assistant.subtitle')}</p>
        </div>
        {turns.length > 0 && !busy && (
          <HeaderButton label={t('assistant.clear')} onClick={onClear}>
            <TrashIcon />
          </HeaderButton>
        )}
        <HeaderButton label={t('assistant.close')} onClick={onClose}>
          <CloseIcon />
        </HeaderButton>
      </header>

      <div ref={list} role="log" aria-label={t('assistant.log')} className="relative flex-1 overflow-y-auto overscroll-contain px-4 py-4">
        {turns.length === 0 ? (
          <Welcome onPick={send} />
        ) : (
          <ol className="space-y-6">
            {turns.map((turn) => (
              <li key={turn.id} ref={turn === newest ? last : undefined} className="space-y-3">
                <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-ink px-4 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap text-on-ink">
                  {turn.text}
                </p>
                {turn.answer && <Answer answer={turn.answer} onNavigate={onNavigate} />}
                {turn.error && <ErrorAnswer error={turn.error} onRetry={() => send(turn.text)} onNavigate={onNavigate} />}
                {!turn.answer && !turn.error && <p className="animate-pulse text-sm text-muted">{t('assistant.thinking')}</p>}
              </li>
            ))}
          </ol>
        )}
      </div>

      <form onSubmit={submit} className="border-t border-beige bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="flex items-end gap-2">
          <textarea
            ref={input}
            rows={1}
            value={draft}
            maxLength={MESSAGE_MAX}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={t('assistant.placeholder')}
            aria-label={t('assistant.placeholder')}
            enterKeyHint="send"
            // 16px: a smaller font makes iOS zoom the page in.
            className="input-lux resize-none rounded-3xl px-4 py-2.5 text-base! leading-normal sm:text-sm!"
          />
          <button
            type="submit"
            disabled={busy || !text}
            aria-label={t('assistant.send')}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink text-on-ink transition-[background-color,opacity] duration-300 hover:bg-primary-hover disabled:opacity-40"
          >
            <SendIcon className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-2 text-xs leading-snug text-muted">
          {draft.length > MESSAGE_MAX - 100
            ? t('assistant.tooLong', { count: draft.length, max: MESSAGE_MAX })
            : left !== null && turns.length > 0
              ? t('assistant.left', { count: left })
              : t('assistant.privacy')}
        </p>
      </form>
    </motion.section>
  );
}

function HeaderButton({ label, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-beige/60 hover:text-ink"
    >
      {children}
    </button>
  );
}

function Welcome({ onPick }) {
  const { t } = useTranslation();
  const examples = t('assistant.examples', { returnObjects: true });
  return (
    <div>
      <p className="text-sm leading-relaxed text-ink-soft">{t('assistant.hello')}</p>
      <h3 className="mt-6 font-sans text-xs font-medium text-muted">{t('assistant.examplesTitle')}</h3>
      <ul className="mt-2 space-y-2">
        {(Array.isArray(examples) ? examples : []).map((example) => (
          <li key={example}>
            <button
              type="button"
              onClick={() => onPick(example)}
              className="w-full rounded-2xl border border-beige bg-surface px-4 py-3 text-left text-sm leading-snug text-ink transition-colors duration-300 hover:border-beige-dark hover:bg-beige/40"
            >
              {example}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
