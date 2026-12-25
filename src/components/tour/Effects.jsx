import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { useThree } from '@react-three/fiber';
import { ToneMappingMode } from 'postprocessing';
import { QUALITY } from './quality';

/*
 * Post-processing chain. The composer renders in half-float, so lamps and
 * bright windows keep values above 1 for the bloom; ACES Filmic tone mapping
 * happens here (the composer switches the renderer's own tone mapping off),
 * then a light vignette and SMAA on the final LDR image.
 *
 * "high": N8AO ambient occlusion + bloom. "medium" (phones): no AO, no
 * bloom — tone mapping, vignette and SMAA only.
 *
 * A chunk of its own (postprocessing + n8ao), loaded after the flat is on
 * screen; until then the renderer's own ACES tone mapping is used.
 */
export default function Effects({ quality }) {
  const q = QUALITY[quality];
  const gl = useThree((s) => s.gl);
  if (gl.getContext().isContextLost()) return null; // the composer cannot be built then; GraphicsGuard restarts the scene
  return (
    <EffectComposer key={quality} multisampling={0} stencilBuffer={false}>
      {q.ao && (
        <N8AO halfRes aoRadius={0.55} distanceFalloff={0.5} intensity={2.2} aoSamples={8} denoiseSamples={4} denoiseRadius={8} />
      )}
      {q.bloom && <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.25} intensity={0.55} radius={0.7} />}
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.32} darkness={0.42} />
      <SMAA />
    </EffectComposer>
  );
}
