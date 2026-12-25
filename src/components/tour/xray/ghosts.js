import { Color, Group, HalfFloatType, Mesh, WebGLRenderTarget } from 'three';

/*
 * See-through copies of the flat's materials. The originals are never
 * touched: meshes borrow a copy while "Texnik ko'rinish" is on and get
 * their own material back afterwards, so the normal tour pays nothing.
 * Meshes are told apart by userData.xray, set in Apartment.jsx:
 * 'wall' | 'frame' | 'keep' (floors, slab, glass); anything else is furniture.
 */
const LOOK = {
  wall: { opacity: 0.17, solid: false, tint: 0.1 },
  frame: { opacity: 0.45, solid: false, tint: 0 },
  furniture: { opacity: 0.2, solid: true, tint: 0.45 },
};
const PALE = new Color('#d5d8da');

const roleOf = (mesh, root) => {
  for (let o = mesh; o && o !== root; o = o.parent) if (o.userData.xray) return o.userData.xray;
  return 'furniture';
};

export function createGhosts(root) {
  const pairs = [];
  const copies = new Map();
  root.traverse((mesh) => {
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    const role = roleOf(mesh, root);
    if (role === 'keep') return;
    const key = `${mesh.material.uuid}:${role}`;
    if (!copies.has(key)) {
      const real = mesh.material;
      const ghost = real.clone();
      ghost.transparent = true;
      ghost.forceSinglePass = true; // two-sided cloth in one pass
      copies.set(key, { real, ghost, look: LOOK[role], from: real.color.clone(), sample: mesh });
    }
    pairs.push({ mesh, real: mesh.material, ghost: copies.get(key).ghost, order: mesh.renderOrder });
  });
  const list = [...copies.values()];
  let worn = false;

  return {
    /** Compile the copies before the first frame needs them, so switching on does not stutter. */
    async warm(gl, scene, camera, extra) {
      const group = new Group();
      for (const { sample, ghost } of list) group.add(new Mesh(sample.geometry, ghost));
      for (const { geometry, material } of extra) group.add(new Mesh(geometry, material));
      const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType }); // what the composer draws into
      const before = gl.getRenderTarget();
      gl.setRenderTarget(target);
      const done = gl.compileAsync(group, camera, scene);
      gl.setRenderTarget(before);
      await Promise.race([done, new Promise((r) => setTimeout(r, 2500))]);
      target.dispose();
    },
    wear(on) {
      if (on === worn) return;
      worn = on;
      for (const p of pairs) {
        p.mesh.material = on ? p.ghost : p.real;
        p.mesh.renderOrder = on ? 0 : p.order; // see-through parts sort by distance only
      }
    },
    /** x: 0 = as built, 1 = see-through. Lamp glow and night colours keep following the originals. */
    update(x) {
      for (const { real, ghost, look, from } of list) {
        ghost.opacity = real.opacity + (look.opacity * real.opacity - real.opacity) * x;
        ghost.depthWrite = look.solid || ghost.opacity > 0.6;
        ghost.color.copy(from).lerp(PALE, look.tint * x);
        if (ghost.emissiveIntensity !== undefined) ghost.emissiveIntensity = real.emissiveIntensity;
      }
    },
    dispose() {
      this.wear(false);
      for (const { ghost } of list) ghost.dispose();
    },
  };
}
