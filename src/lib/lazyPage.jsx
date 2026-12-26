import { lazy, useState } from 'react';

const RELOADED_KEY = 'dh_chunk_reload';

/** A page file that is gone usually means a new deploy: load the site again, but not in a loop. */
function reloadOnce(error) {
  try {
    if (Date.now() - Number(sessionStorage.getItem(RELOADED_KEY)) < 30_000) throw error;
    sessionStorage.setItem(RELOADED_KEY, String(Date.now()));
  } catch {
    throw error;
  }
  window.location.reload();
  return new Promise(() => {}); // nothing more to draw: the page is reloading
}

/**
 * React.lazy for a page people open all the time. Once `Page.preload()` has
 * finished, the page is drawn at once, without the loading state React.lazy
 * always shows for a moment.
 */
export function lazyPage(load) {
  let Ready = null;
  let pending = null;
  const get = () => {
    pending ??= load().then(
      (m) => {
        Ready = m.default;
        return m;
      },
      (error) => {
        pending = null; // try again next time
        throw error;
      }
    );
    return pending;
  };
  const Later = lazy(() => get().catch(reloadOnce));

  function LazyPage(props) {
    const [Shown] = useState(() => Ready ?? Later);
    return <Shown {...props} />;
  }
  LazyPage.preload = () => get().then(() => {}, () => {});
  return LazyPage;
}

const FIRST_TOUCH = ['pointermove', 'pointerdown', 'touchstart', 'wheel', 'keydown'];

/** Runs `task` once, the first time the visitor moves the mouse, touches, scrolls or types. */
export function onFirstInteraction(task) {
  const run = () => {
    FIRST_TOUCH.forEach((type) => window.removeEventListener(type, run, true));
    task();
  };
  FIRST_TOUCH.forEach((type) => window.addEventListener(type, run, { capture: true, passive: true }));
}
