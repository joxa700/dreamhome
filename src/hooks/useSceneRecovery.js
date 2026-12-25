import { useCallback, useEffect, useRef, useState } from 'react';
import { markUnstable } from '../components/tour/quality';
import { hasWebGL } from '../lib/webgl';

const MAX_LOSSES = 3; // within a minute: this device cannot hold the scene
const RETRY_MS = 500;
const RETRIES = 12; // a crashed GPU process needs a few seconds to come back

/*
 * Keeps a 3D page alive when its graphics are cut off. A lost WebGL context
 * cannot be repaired in place (reflections, baked shadows and
 * post-processing are gone even if the browser gives it back), so the page
 * drops the canvas, waits until WebGL works again and mounts a new one, on
 * "medium". Used by the tour and the showroom, with GraphicsGuard inside.
 *
 * status: 'ok' → render the canvas with key={sceneKey}; 'recovering' → a
 * loader, no canvas; 'failed' → a message with a reload button.
 * onLowered(reason): "high" was switched to "medium", 'lost' | 'stall'.
 */
export function useSceneRecovery({ quality, setQuality, onLowered }) {
  const [scene, setScene] = useState({ sceneKey: 0, status: 'ok' });
  const losses = useRef([]);
  const live = useRef(null);
  live.current = { quality, setQuality, onLowered };

  const lower = useCallback((reason) => {
    const now = live.current;
    if (now.quality !== 'high') return;
    markUnstable();
    now.setQuality('medium');
    now.onLowered?.(reason);
  }, []);

  const onStall = useCallback(() => lower('stall'), [lower]);
  const onLost = useCallback(() => {
    const now = performance.now();
    losses.current = [...losses.current.filter((at) => now - at < 60000), now];
    lower('lost');
    const status = losses.current.length > MAX_LOSSES ? 'failed' : 'recovering';
    setScene((s) => ({ ...s, status }));
  }, [lower]);

  useEffect(() => {
    if (scene.status !== 'recovering') return undefined;
    let left = RETRIES;
    const timer = setInterval(() => {
      left -= 1;
      if (hasWebGL()) setScene((s) => ({ sceneKey: s.sceneKey + 1, status: 'ok' }));
      else if (left <= 0) setScene((s) => ({ ...s, status: 'failed' }));
    }, RETRY_MS);
    return () => clearInterval(timer);
  }, [scene.status]);

  return { ...scene, onLost, onStall };
}
