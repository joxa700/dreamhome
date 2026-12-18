import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { AdditiveBlending, CanvasTexture, Color, DoubleSide, MeshStandardMaterial, SRGBColorSpace } from 'three';
import { KIOSK } from './layout';

/*
 * The smart kiosk ("aqlli kassa") by the door — nobody stands behind it.
 * A slim ink-lacquered pillar with glowing gold edges, a receipt slot, and
 * a holographic screen that hovers above it with a gentle idle float: a
 * faint gold beam rises from the pillar's emitter to the screen and a warm
 * halo lies on the floor (no real light: one more light would cost every
 * pixel of the hall). The screen shows the cart and "E — pay"; focus (the
 * player looking at it within reach) brightens the edges and the halo.
 * `printing` runs the receipt out of the slot.
 */

const SERIF = '"Playfair Display", Georgia, serif';
const SANS = 'Inter, system-ui, sans-serif';

const PILLAR = { w: 0.46, h: 1.08, d: 0.34 };
const SCREEN = { w: 0.74, h: 0.46, y: 1.42 };
const GOLD = new Color('#d9b26a');

function drawScreen(canvas, { eyebrow, title, line, hint, count }) {
  const g = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  g.clearRect(0, 0, w, h);

  // tinted glass with a soft vertical falloff
  const bg = g.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, 'rgba(34, 30, 24, 0.82)');
  bg.addColorStop(1, 'rgba(22, 20, 17, 0.9)');
  g.fillStyle = bg;
  const r = 34;
  g.beginPath();
  g.roundRect(6, 6, w - 12, h - 12, r);
  g.fill();
  // scan lines: the "hologram"
  g.fillStyle = 'rgba(217, 178, 106, 0.05)';
  for (let y = 10; y < h - 10; y += 6) g.fillRect(10, y, w - 20, 2);
  // gold rim
  g.strokeStyle = 'rgba(217, 178, 106, 0.95)';
  g.lineWidth = 5;
  g.beginPath();
  g.roundRect(6, 6, w - 12, h - 12, r);
  g.stroke();

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#d9b26a';
  g.font = `500 ${Math.round(h * 0.075)}px ${SANS}`;
  g.fillText(eyebrow, w / 2, h * 0.17);

  g.fillStyle = '#faf8f3';
  let size = Math.round(h * 0.2);
  g.font = `500 ${size}px ${SERIF}`;
  while (g.measureText(title).width > w * 0.84 && size > 16) {
    size -= 2;
    g.font = `500 ${size}px ${SERIF}`;
  }
  g.fillText(title, w / 2, h * 0.38);

  // the cart line, with a gold count bubble
  g.font = `500 ${Math.round(h * 0.085)}px ${SANS}`;
  g.fillStyle = count > 0 ? '#f1e3c4' : 'rgba(250, 248, 243, 0.65)';
  g.fillText(line, w / 2, h * 0.6);

  // the call to action, in a pill
  g.font = `600 ${Math.round(h * 0.078)}px ${SANS}`;
  const tw = g.measureText(hint).width + h * 0.16;
  const ph = h * 0.15;
  g.fillStyle = '#d9b26a';
  g.beginPath();
  g.roundRect(w / 2 - tw / 2, h * 0.8 - ph / 2, tw, ph, ph / 2);
  g.fill();
  g.fillStyle = '#1f1f1f';
  g.fillText(hint, w / 2, h * 0.8 + 1);
}

/** A radial gold gradient: the floor halo and the beam. */
function glowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255, 214, 150, 0.9)');
  grd.addColorStop(0.45, 'rgba(230, 180, 100, 0.35)');
  grd.addColorStop(1, 'rgba(230, 180, 100, 0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** The printed receipt: a header, item lines, a total and a barcode. */
function paperTexture() {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 208;
  const g = c.getContext('2d');
  g.fillStyle = '#fffdf8';
  g.fillRect(0, 0, 160, 208);
  g.fillStyle = '#1f1f1f';
  g.fillRect(40, 16, 80, 7);
  g.fillStyle = '#9a958c';
  for (const [y, w] of [
    [44, 110],
    [60, 90],
    [76, 104],
    [92, 70],
  ]) {
    g.fillRect(18, y, w, 4);
    g.fillRect(142 - 22, y, 22, 4);
  }
  g.fillStyle = '#1f1f1f';
  g.fillRect(18, 118, 50, 6);
  g.fillRect(100, 118, 42, 6);
  for (let x = 30; x < 130; x += 4) g.fillRect(x, 150, (x * 7) % 3 === 0 ? 2 : 1, 26);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function beamTexture() {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 128, 0, 0);
  grd.addColorStop(0, 'rgba(255, 214, 150, 0.22)');
  grd.addColorStop(1, 'rgba(255, 214, 150, 0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 4, 128);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

export default function Kiosk({ labels, focused = false, printing = false }) {
  const screen = useRef();
  const halo = useRef();
  const paper = useRef();
  const focus = useRef(0);
  const print = useRef(0);

  const res = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 640;
    const screenTex = new CanvasTexture(canvas);
    screenTex.colorSpace = SRGBColorSpace;
    screenTex.anisotropy = 4;
    return {
      canvas,
      screenTex,
      glow: glowTexture(),
      beam: beamTexture(),
      paperTex: paperTexture(),
      body: new MeshStandardMaterial({ color: '#1d1c1a', roughness: 0.32, metalness: 0.35 }),
      edge: new MeshStandardMaterial({ color: '#b8975a', roughness: 0.28, metalness: 1, emissive: GOLD.clone(), emissiveIntensity: 0.3 }),
      slot: new MeshStandardMaterial({ color: '#0d0d0c', roughness: 0.6 }),
      paper: new MeshStandardMaterial({ roughness: 0.9, side: DoubleSide }),
    };
  }, []);

  useEffect(() => {
    res.paper.map = res.paperTex;
    res.paper.needsUpdate = true;
  }, [res]);

  useEffect(() => {
    let alive = true;
    const draw = () => {
      if (!alive) return;
      drawScreen(res.canvas, labels);
      res.screenTex.needsUpdate = true;
    };
    draw();
    document.fonts?.ready.then(draw);
    return () => {
      alive = false;
    };
  }, [res, labels]);

  useEffect(
    () => () => {
      res.screenTex.dispose();
      res.glow.dispose();
      res.beam.dispose();
      res.paperTex.dispose();
      ['body', 'edge', 'slot', 'paper'].forEach((k) => res[k].dispose());
    },
    [res]
  );

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    focus.current += ((focused ? 1 : 0) - focus.current) * (1 - Math.exp(-dt * 8));
    const k = focus.current;
    if (screen.current) {
      // idle float: a slow bob and a breath of tilt
      screen.current.position.y = SCREEN.y + Math.sin(t * 1.25) * 0.018;
      screen.current.rotation.x = -0.12 + Math.sin(t * 0.8) * 0.012;
      screen.current.rotation.y = Math.sin(t * 0.55) * 0.03;
    }
    // a slow breath of light along the edges, brighter when looked at
    res.edge.emissiveIntensity = 0.28 + 0.06 * Math.sin(t * 2.1) + k * 0.4;
    if (halo.current) halo.current.material.opacity = 0.32 + k * 0.35 + Math.sin(t * 1.25) * 0.04;
    // receipt: out of the slot, hold, then gone
    print.current = printing ? Math.min(1, print.current + dt / 2.2) : Math.max(0, print.current - dt * 1.5);
    if (paper.current) {
      const p = print.current;
      paper.current.visible = p > 0.01;
      paper.current.scale.y = Math.max(0.001, p);
      paper.current.position.y = -0.13 * p;
      // show only the part already out of the slot (no squashed print)
      res.paperTex.repeat.y = Math.max(0.001, p);
      res.paperTex.offset.y = 1 - p;
    }
  });

  const edgeX = PILLAR.w / 2 - 0.012;
  const edgeZ = PILLAR.d / 2 - 0.012;

  return (
    <group position={[KIOSK.x, 0, KIOSK.z]} rotation-y={KIOSK.rot}>
      {/* floor halo */}
      <mesh ref={halo} rotation-x={-Math.PI / 2} position-y={0.006} renderOrder={1}>
        <planeGeometry args={[1.9, 1.9]} />
        <meshBasicMaterial map={res.glow} transparent opacity={0.35} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
      </mesh>
      {/* plinth */}
      <mesh position-y={0.02} material={res.edge}>
        <cylinderGeometry args={[0.36, 0.38, 0.04, 48]} />
      </mesh>
      {/* the pillar */}
      <RoundedBox args={[PILLAR.w, PILLAR.h, PILLAR.d]} radius={0.05} smoothness={4} position-y={0.04 + PILLAR.h / 2} material={res.body} castShadow />
      {/* gold edges: the four vertical corners and the top rim */}
      {[
        [edgeX, edgeZ],
        [-edgeX, edgeZ],
        [edgeX, -edgeZ],
        [-edgeX, -edgeZ],
      ].map(([x, z]) => (
        <mesh key={`${x}-${z}`} position={[x, 0.04 + PILLAR.h / 2, z]} material={res.edge}>
          <boxGeometry args={[0.014, PILLAR.h - 0.08, 0.014]} />
        </mesh>
      ))}
      <mesh position-y={0.04 + PILLAR.h + 0.006} material={res.edge}>
        <boxGeometry args={[PILLAR.w - 0.03, 0.012, PILLAR.d - 0.03]} />
      </mesh>
      {/* the emitter on top */}
      <mesh position-y={0.04 + PILLAR.h + 0.02} material={res.edge}>
        <cylinderGeometry args={[0.07, 0.08, 0.02, 32]} />
      </mesh>
      {/* the beam up to the screen */}
      <mesh position-y={0.04 + PILLAR.h + 0.17} renderOrder={2}>
        <cylinderGeometry args={[0.26, 0.06, 0.3, 32, 1, true]} />
        <meshBasicMaterial map={res.beam} transparent depthWrite={false} blending={AdditiveBlending} side={DoubleSide} toneMapped={false} />
      </mesh>
      {/* receipt slot on the front, and the paper it prints */}
      <group position={[0, 0.8, PILLAR.d / 2 + 0.002]}>
        <mesh material={res.slot}>
          <boxGeometry args={[0.24, 0.018, 0.006]} />
        </mesh>
        <mesh position={[0, 0.016, 0.002]} material={res.edge}>
          <boxGeometry args={[0.27, 0.006, 0.006]} />
        </mesh>
        <group position-z={0.012}>
          <mesh ref={paper} visible={false} material={res.paper}>
            <planeGeometry args={[0.2, 0.26]} />
          </mesh>
        </group>
      </group>
      {/* a gold monogram on the front */}
      <mesh position={[0, 0.46, PILLAR.d / 2 + 0.003]} material={res.edge}>
        <torusGeometry args={[0.05, 0.004, 8, 40]} />
      </mesh>
      {/* the floating holographic screen */}
      <group ref={screen} position-y={SCREEN.y}>
        <mesh renderOrder={3}>
          <planeGeometry args={[SCREEN.w, SCREEN.h]} />
          <meshBasicMaterial map={res.screenTex} transparent depthWrite={false} side={DoubleSide} toneMapped={false} />
        </mesh>
        <mesh position-z={-0.004} renderOrder={2}>
          <planeGeometry args={[SCREEN.w + 0.12, SCREEN.h + 0.12]} />
          <meshBasicMaterial map={res.glow} transparent opacity={0.4} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}
