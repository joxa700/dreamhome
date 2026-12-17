import {
  CanvasTexture,
  Color,
  DoubleSide,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three';

/*
 * Shared materials and procedural floor textures (drawn on a canvas, so the
 * tour downloads no image files). Palette: ivory walls, oak / walnut wood,
 * warm stone, dark-gray accents — the DREAMHOME design tokens.
 */

// Deterministic noise so every visit looks the same.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function canvasTexture(size, draw, metres) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.anisotropy = 8;
  tex.userData.metres = metres; // one canvas covers this many metres
  return tex;
}

/** Oak planks, 1 canvas = 2 m. */
function parquet() {
  return canvasTexture(
    1024,
    (g, size) => {
      const r = rng(7);
      const plankW = size / 11; // ~18 cm planks
      const tones = ['#c9a47a', '#c29c71', '#cfab82', '#bd966b', '#c6a075', '#d2b088'];
      for (let col = 0; col < 11; col += 1) {
        let y = -r() * size;
        while (y < size) {
          const len = size * (0.35 + r() * 0.4);
          g.fillStyle = tones[Math.floor(r() * tones.length)];
          g.fillRect(col * plankW, y, plankW, len);
          // grain
          g.globalAlpha = 0.07;
          for (let i = 0; i < 14; i += 1) {
            g.fillStyle = r() > 0.5 ? '#8a6a45' : '#e8cfa8';
            g.fillRect(col * plankW + r() * plankW, y, 1 + r() * 2, len);
          }
          g.globalAlpha = 1;
          g.fillStyle = 'rgba(80, 58, 35, 0.35)';
          g.fillRect(col * plankW, y, plankW, 2);
          y += len;
        }
        g.fillStyle = 'rgba(80, 58, 35, 0.3)';
        g.fillRect(col * plankW, 0, 1.5, size);
      }
    },
    2
  );
}

/** 60×60 cm warm porcelain tiles, 1 canvas = 1.2 m. */
function tile() {
  return canvasTexture(
    512,
    (g, size) => {
      const r = rng(11);
      g.fillStyle = '#d6cfc3';
      g.fillRect(0, 0, size, size);
      const t = size / 2;
      for (let i = 0; i < 2; i += 1)
        for (let j = 0; j < 2; j += 1) {
          const v = Math.floor(r() * 8);
          g.fillStyle = `rgb(${232 - v}, ${227 - v}, ${218 - v})`;
          g.fillRect(i * t + 2, j * t + 2, t - 4, t - 4);
          g.globalAlpha = 0.05;
          for (let k = 0; k < 40; k += 1) {
            g.fillStyle = r() > 0.5 ? '#9e9686' : '#ffffff';
            g.fillRect(i * t + r() * t, j * t + r() * t, 2 + r() * 6, 2 + r() * 6);
          }
          g.globalAlpha = 1;
        }
    },
    1.2
  );
}

/** Large stone slabs with soft veins for the bathroom, 1 canvas = 1.2 m. */
function stone() {
  return canvasTexture(
    512,
    (g, size) => {
      const r = rng(23);
      g.fillStyle = '#cfc8bc';
      g.fillRect(0, 0, size, size);
      g.fillStyle = '#e4ded3';
      g.fillRect(2, 2, size - 4, size / 2 - 4);
      g.fillRect(2, size / 2 + 2, size - 4, size / 2 - 4);
      g.strokeStyle = 'rgba(150, 140, 125, 0.18)';
      for (let v = 0; v < 6; v += 1) {
        g.lineWidth = 0.6 + r() * 1.4;
        g.beginPath();
        let x = r() * size;
        let y = 0;
        g.moveTo(x, y);
        while (y < size) {
          x += (r() - 0.5) * 40;
          y += 20 + r() * 30;
          g.lineTo(x, y);
        }
        g.stroke();
      }
    },
    1.2
  );
}

let cache = null;

export function getMaterials() {
  if (cache) return cache;
  const floorTextures = { parquet: parquet(), tile: tile(), stone: stone() };
  cache = {
    floorTextures,
    floor: (kind, w, d) => {
      const map = floorTextures[kind].clone();
      map.needsUpdate = true;
      const m = map.userData.metres;
      map.repeat.set(w / m, d / m);
      return new MeshStandardMaterial({ map, roughness: kind === 'parquet' ? 0.62 : 0.45, metalness: 0 });
    },
    wall: new MeshStandardMaterial({ color: '#f2eee6', roughness: 0.95 }),
    cap: new MeshStandardMaterial({ color: '#2b2926', roughness: 0.8 }),
    ceiling: new MeshStandardMaterial({ color: '#f7f4ee', roughness: 1, side: DoubleSide }),
    frame: new MeshStandardMaterial({ color: '#3a3835', roughness: 0.5, metalness: 0.3 }),
    glass: new MeshStandardMaterial({
      color: '#cfe0e6',
      roughness: 0.05,
      metalness: 0.1,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      emissive: new Color('#1d2838'),
      emissiveIntensity: 0,
    }),
    door: new MeshStandardMaterial({ color: '#5b4632', roughness: 0.55 }),
    stoneTop: new MeshStandardMaterial({ color: '#ebe6dc', roughness: 0.3 }),
    ground: new MeshStandardMaterial({ color: '#d3cfc6', roughness: 1 }),
    slab: new MeshStandardMaterial({ color: '#cbbfa9', roughness: 0.9 }),
    lightDisc: new MeshStandardMaterial({ color: '#ffffff', emissive: new Color('#ffe2b8'), emissiveIntensity: 0.2 }),
  };
  return cache;
}
