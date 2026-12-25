import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';

const SLOW_FRAME = 0.2; // seconds
const SLOW_FRAMES = 8; // in a row: one long frame (shaders, a big model) is normal

/**
 * Watches the canvas it is in (tour and showroom). onLost: the browser took the
 * WebGL context away (GPU crash, driver reset, out of memory) and the picture
 * stands still. onStall: the scene is on screen, but the device draws under
 * 5 frames a second. The page answers with useSceneRecovery.
 */
export default function GraphicsGuard({ ready, onLost, onStall }) {
  const gl = useThree((s) => s.gl);
  const slow = useRef(0);

  useEffect(() => {
    const canvas = gl.domElement;
    if (gl.getContext().isContextLost()) onLost(); // before anyone listened
    canvas.addEventListener('webglcontextlost', onLost);
    return () => canvas.removeEventListener('webglcontextlost', onLost);
  }, [gl, onLost]);

  useFrame((_, dt) => {
    slow.current = ready && dt > SLOW_FRAME ? slow.current + 1 : 0;
    if (slow.current >= SLOW_FRAMES) {
      slow.current = 0;
      onStall();
    }
  });
  return null;
}
