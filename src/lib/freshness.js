import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

/*
 * A tab left open across a deploy keeps running the old JavaScript (it is a
 * single-page app: nothing reloads it). That once showed the old "we sent a
 * link" sign-up message after the code screen had shipped.
 *
 * Production only: when the tab comes back into view (at most once a
 * minute) we fetch index.html and compare its main script with the one this
 * tab runs. If a new build is live, the next in-app navigation becomes a full
 * page load of that same address, so the visitor never loses what they were
 * about to open and never sees the old code again.
 */

const CHECK_EVERY_MS = 60_000;
const SCRIPT_RE = /\/assets\/index-[\w-]+\.js/;

const currentScript = () =>
  [...document.querySelectorAll('script[type="module"][src]')].map((s) => s.src.match(SCRIPT_RE)?.[0]).find(Boolean);

async function newBuildIsLive(mine) {
  try {
    const res = await fetch('/', { cache: 'no-store', headers: { Accept: 'text/html' } });
    if (!res.ok) return false;
    const live = (await res.text()).match(SCRIPT_RE)?.[0];
    return Boolean(live && live !== mine);
  } catch {
    return false; // offline: keep going
  }
}

export function useReloadOnNewBuild() {
  const { pathname } = useLocation();
  const stale = useRef(false);
  const first = useRef(true);

  useEffect(() => {
    const mine = currentScript();
    if (!import.meta.env.PROD || !mine) return undefined;
    let lastCheck = Date.now();
    const check = async () => {
      if (document.visibilityState !== 'visible' || stale.current) return;
      if (Date.now() - lastCheck < CHECK_EVERY_MS) return;
      lastCheck = Date.now();
      stale.current = await newBuildIsLive(mine);
    };
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => {
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
    };
  }, []);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    // The router already moved to the new address: load it fresh.
    if (stale.current) window.location.reload();
  }, [pathname]);
}
